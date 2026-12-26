import fs from "node:fs";
import path from "node:path";
import { CACHE, ensureTts, getVoice, runWorker } from "./piper.mjs";

const outDir = path.join(CACHE, "samples");
const requested = process.argv.slice(2).filter((arg) => !arg.startsWith("--"));
const names = requested.length > 0 ? requested : ["lessac", "cori", "ryan"];

const samples = [
  { id: "1-word-opportunity", text: "opportunity", scale: 1.15 },
  { id: "2-example-routine", text: "I usually wake up at seven o'clock.", scale: 1.05 },
  { id: "3-listening-exam", text: "By the time we got there, the shop had closed.", scale: 1.05 },
  {
    id: "4-reading",
    text: "Every Saturday morning, my family goes to the local market. We buy fresh bread, vegetables and fruit for the whole week.",
    scale: 1.02,
  },
];

ensureTts();
fs.mkdirSync(outDir, { recursive: true });

for (const name of names) {
  const voice = getVoice(name);
  const dir = path.join(outDir, name);
  fs.mkdirSync(dir, { recursive: true });
  const jobs = samples.map((sample) => ({
    ...sample,
    voice: name,
    file: path.join(dir, `${sample.id}.m4a`),
  }));
  const workRoot = path.join(CACHE, "work", `samples-${name}-${Date.now()}`);
  try {
    await runWorker({ voices: [voice], jobs, workRoot, label: name });
  } finally {
    fs.rmSync(workRoot, { recursive: true, force: true });
  }
  for (const job of jobs) {
    if (!fs.existsSync(job.file) || fs.statSync(job.file).size <= 500) {
      throw new Error(`Не создан сэмпл: ${job.file}`);
    }
  }
  console.log(`${voice.label}: ${dir}`);
}

console.log(`\nГотово. Сэмплы: ${outDir}`);
