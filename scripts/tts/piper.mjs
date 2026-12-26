import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

export const ROOT = path.resolve(import.meta.dirname, "../..");
export const CACHE = path.join(ROOT, ".cache-tts");
export const WORKER = path.join(ROOT, "scripts/tts/worker.py");
export const PYTHON = process.env.TTS_PYTHON ?? path.join(CACHE, "venv/bin/python");
export const VOICES = JSON.parse(
  fs.readFileSync(path.join(ROOT, "scripts/tts/voices.json"), "utf8")
);

export function getVoice(name) {
  const voice = VOICES[name];
  if (!voice) {
    throw new Error(`Неизвестный голос: ${name}. Доступны: ${Object.keys(VOICES).join(", ")}`);
  }
  const dir = path.join(CACHE, name);
  const model = fs.existsSync(dir)
    ? fs.readdirSync(dir).find((entry) => entry.endsWith(".onnx"))
    : null;
  if (!model) {
    throw new Error(`Голос ${name} не найден в ${dir}. Сначала запустите ./scripts/tts/setup.sh ${name}`);
  }
  return { ...voice, name, dir, modelPath: path.join(dir, model) };
}

export function ensureTts() {
  if (!fs.existsSync(PYTHON)) {
    throw new Error(`Нет Python в ${PYTHON}. Сначала запустите ./scripts/tts/setup.sh`);
  }
}

export async function runWorker({ voices, jobs, workRoot, label = voices[0].name }) {
  fs.mkdirSync(workRoot, { recursive: true });
  const resultPath = path.join(workRoot, "result.json");
  const configPath = path.join(workRoot, "jobs.json");
  const workDir = path.join(workRoot, "wav");
  fs.rmSync(resultPath, { force: true });
  fs.writeFileSync(
    configPath,
    JSON.stringify({
      models: Object.fromEntries(voices.map((voice) => [voice.name, voice.modelPath])),
      workDir,
      resultPath,
      jobs: jobs.map((job) => ({
        id: job.id,
        text: job.text,
        file: job.file,
        voice: job.voice ?? voices[0].name,
        scale: job.scale ?? 1,
      })),
    })
  );

  await new Promise((resolve, reject) => {
    const child = spawn(PYTHON, [WORKER, configPath], {
      stdio: ["ignore", "ignore", "pipe"],
    });
    let pending = "";
    child.stderr.on("data", (chunk) => {
      pending += chunk.toString();
      const lines = pending.split("\n");
      pending = lines.pop() ?? "";
      for (const line of lines) {
        if (line.trim()) process.stderr.write(`[${label}] ${line.trim()}\n`);
      }
    });
    child.on("error", reject);
    child.on("close", (code) => {
      if (pending.trim()) process.stderr.write(`[${label}] ${pending.trim()}\n`);
      if (code === 0) resolve();
      else reject(new Error(`Worker ${label} завершился с кодом ${code}`));
    });
  });

  if (!fs.existsSync(resultPath)) {
    throw new Error(`Worker ${label} не вернул результат`);
  }
  return JSON.parse(fs.readFileSync(resultPath, "utf8"));
}
