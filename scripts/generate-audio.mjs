import { execFile } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { promisify } from "node:util";

const run = promisify(execFile);
const root = process.cwd();
const contentDir = path.join(root, "src/content");
const audioDir = path.join(root, "public/audio");
const voice = process.env.AUDIO_VOICE ?? "Samantha";
const rate = process.env.AUDIO_RATE ?? "155";
const jobs = Math.max(1, Math.min(8, Number(process.env.AUDIO_JOBS ?? 4)));
const force = process.argv.includes("--force");
const prefixes = process.argv.slice(2).filter((arg) => !arg.startsWith("--"));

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

function walk(node, map) {
  if (!node || typeof node !== "object") return;
  if (Array.isArray(node)) {
    for (const item of node) walk(item, map);
    return;
  }
  if (typeof node.audio === "string") {
    const text = resolveText(node);
    if (!text) {
      throw new Error(`No text found for audio "${node.audio}"`);
    }
    const existing = map.get(node.audio);
    if (existing && existing !== text) {
      throw new Error(`Conflicting text for audio "${node.audio}"`);
    }
    map.set(node.audio, text);
  }
  for (const value of Object.values(node)) walk(value, map);
}

const audioMap = new Map();
for (const relative of collectAudioFiles(contentDir)) {
  const json = JSON.parse(fs.readFileSync(path.join(contentDir, relative), "utf8"));
  walk(json, audioMap);
}

fs.mkdirSync(audioDir, { recursive: true });

const queue = [];
let skipped = 0;
let filtered = 0;

for (const [id, text] of audioMap) {
  if (prefixes.length > 0 && !prefixes.some((prefix) => id.startsWith(prefix))) {
    filtered += 1;
    continue;
  }
  const target = path.join(audioDir, `${id}.m4a`);
  if (!force && fs.existsSync(target) && fs.statSync(target).size > 500) {
    skipped += 1;
    continue;
  }
  queue.push({ id, text, target });
}

const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "english-course-audio-"));
let generated = 0;
let nextIndex = 0;

async function worker() {
  while (nextIndex < queue.length) {
    const item = queue[nextIndex];
    nextIndex += 1;
    const aiff = path.join(tempDir, `${item.id}.aiff`);
    await run("say", ["-v", voice, "-r", rate, "-o", aiff, item.text]);
    await run("afconvert", ["-f", "m4af", "-d", "aac", "-b", "64000", aiff, item.target]);
    fs.rmSync(aiff, { force: true });
    generated += 1;
    process.stdout.write(`.${item.id}`);
  }
}

try {
  await Promise.all(Array.from({ length: Math.min(jobs, queue.length) }, () => worker()));
} finally {
  fs.rmSync(tempDir, { recursive: true, force: true });
}

console.log(
  `\nAudio files: ${audioMap.size}, generated: ${generated}, skipped: ${skipped}${filtered ? `, outside filter: ${filtered}` : ""}`
);
