import fs from "node:fs";
import path from "node:path";
import { CACHE, ROOT, ensureTts, getVoice, runWorker } from "./tts/piper.mjs";

const contentDir = path.join(ROOT, "src/content");
const audioDir = path.join(ROOT, "public/audio");

const args = process.argv.slice(2);
function option(name, fallback) {
  const prefix = `--${name}=`;
  const hit = args.find((arg) => arg.startsWith(prefix));
  return hit ? hit.slice(prefix.length) : fallback;
}

const force = args.includes("--force");
const prefixes = args.filter((arg) => !arg.startsWith("--"));
const defaultVoice = option("voice", "lessac");
const scale = Number(option("scale", "1.05"));
const vocabScale = Number(option("vocab-scale", "1.15"));
const jobs = Math.max(1, Math.min(8, Number(option("jobs", process.env.AUDIO_JOBS ?? 2))));

if (![scale, vocabScale].every((value) => Number.isFinite(value) && value > 0)) {
  console.error("--scale и --vocab-scale должны быть положительными числами");
  process.exit(1);
}

function collectAudioFiles(dir) {
  return fs.readdirSync(dir, { recursive: true }).filter((entry) => entry.endsWith(".json"));
}

function resolveText(obj) {
  if (typeof obj.audioText === "string") return obj.audioText;
  if (typeof obj.en === "string") return obj.en;
  if (Array.isArray(obj.paragraphs)) return obj.paragraphs.join(" ");
  if (Array.isArray(obj.text)) return obj.text.join(" ");
  return null;
}

function resolveVoice(node, fallbackVoice) {
  if (node.speaker === "anna") return "lessac";
  if (node.speaker === "tom") return "ryan";
  return fallbackVoice;
}

function walk(node, map, fallbackVoice) {
  if (!node || typeof node !== "object") return;
  if (Array.isArray(node)) {
    for (const item of node) walk(item, map, fallbackVoice);
    return;
  }
  if (typeof node.audio === "string") {
    const text = resolveText(node);
    if (!text) {
      throw new Error(`No text found for audio "${node.audio}"`);
    }
    const voice = resolveVoice(node, fallbackVoice);
    const existing = map.get(node.audio);
    if (existing && (existing.text !== text || existing.voice !== voice)) {
      throw new Error(`Conflicting text or voice for audio "${node.audio}"`);
    }
    map.set(node.audio, { text, voice });
  }
  for (const value of Object.values(node)) walk(value, map, fallbackVoice);
}

const audioMap = new Map();
for (const relative of collectAudioFiles(contentDir)) {
  const json = JSON.parse(fs.readFileSync(path.join(contentDir, relative), "utf8"));
  walk(json, audioMap, defaultVoice);
}

fs.mkdirSync(audioDir, { recursive: true });
ensureTts();

const voiceCache = new Map();
function loadVoice(name) {
  if (!voiceCache.has(name)) voiceCache.set(name, getVoice(name));
  return voiceCache.get(name);
}

const queue = [];
let skipped = 0;
let filtered = 0;

for (const [id, entry] of audioMap) {
  if (prefixes.length > 0 && !prefixes.some((prefix) => id.startsWith(prefix))) {
    filtered += 1;
    continue;
  }
  const target = path.join(audioDir, `${id}.m4a`);
  if (!force && fs.existsSync(target) && fs.statSync(target).size > 500) {
    skipped += 1;
    continue;
  }
  queue.push({
    id,
    text: entry.text,
    voice: entry.voice,
    target,
    scale: id.startsWith("vocab-") ? vocabScale : scale,
  });
}

if (queue.length === 0) {
  console.log(
    `\nAudio files: ${audioMap.size}, generated: 0, skipped: ${skipped}${filtered ? `, outside filter: ${filtered}` : ""}`
  );
  process.exit(0);
}

const workerCount = Math.min(jobs, queue.length);
const chunks = Array.from({ length: workerCount }, () => []);
queue.forEach((job, index) => chunks[index % workerCount].push(job));
const runRoot = path.join(CACHE, "work", `run-${Date.now()}-${process.pid}`);
const usedVoices = [...new Set(queue.map((job) => job.voice))];

console.log(`Голоса: ${usedVoices.map((name) => `${name} (${loadVoice(name).label})`).join(", ")}`);
console.log(`Файлов к синтезу: ${queue.length}, потоков: ${workerCount}`);

let generated = 0;
try {
  const results = await Promise.all(
    chunks.map((chunk, chunkIndex) => {
      const voices = [...new Set(chunk.map((job) => job.voice))].map(loadVoice);
      return runWorker({
        voices,
        jobs: chunk.map((job) => ({
          id: job.id,
          text: job.text,
          file: job.target,
          voice: job.voice,
          scale: job.scale,
        })),
        workRoot: path.join(runRoot, `w${chunkIndex}`),
        label: workerCount > 1 ? `${voices.map((voice) => voice.name).join("+")} #${chunkIndex + 1}` : voices[0].name,
      });
    })
  );
  const produced = new Set(results.flat().map((item) => item.file));
  for (const job of queue) {
    const stat = fs.existsSync(job.target) ? fs.statSync(job.target) : null;
    if (!produced.has(job.target) || !stat || stat.size <= 500) {
      throw new Error(`Не сгенерирован файл: ${job.id}`);
    }
    generated += 1;
  }
} finally {
  fs.rmSync(runRoot, { recursive: true, force: true });
}

console.log(
  `\nAudio files: ${audioMap.size}, generated: ${generated}, skipped: ${skipped}${filtered ? `, outside filter: ${filtered}` : ""}`
);
