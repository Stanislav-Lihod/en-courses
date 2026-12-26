import fs from "node:fs";

const files = process.argv.slice(2);
if (!files.length) {
  console.error("Usage: node scripts/audit-lesson.mjs <lesson.json> [...]");
  process.exit(1);
}

let failed = 0;

function check(condition, label, errors) {
  if (!condition) errors.push(label);
}

function words(text) {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9'’\s]/g, " ")
    .split(/\s+/)
    .filter(Boolean);
}

for (const file of files) {
  const errors = [];
  let lesson;
  try {
    lesson = JSON.parse(fs.readFileSync(file, "utf8"));
  } catch (error) {
    console.error(`FAIL ${file}: invalid JSON (${error.message})`);
    failed += 1;
    continue;
  }

  const id = lesson.id ?? "?";

  for (const field of ["id", "level", "unitId", "title", "subtitle", "description"]) {
    check(typeof lesson[field] === "string" && lesson[field].trim().length > 0, `missing ${field}`, errors);
  }
  check(Number.isInteger(lesson.order) && lesson.order >= 1 && lesson.order <= 4, "order must be 1..4 inside the unit", errors);
  check(Number.isInteger(lesson.minutes) && lesson.minutes >= 8 && lesson.minutes <= 25, "minutes must be 8..25", errors);
  check(Array.isArray(lesson.goals) && lesson.goals.length >= 3, "goals: need at least 3", errors);

  const theory = Array.isArray(lesson.theory) ? lesson.theory : [];
  check(theory.length >= 3 && theory.length <= 5, `theory: expected 3..5 blocks, got ${theory.length}`, errors);
  check(theory.some((block) => block.type === "table"), "theory: need at least one table", errors);
  check(theory.some((block) => block.type === "tip"), "theory: need at least one tip", errors);
  for (const [index, block] of theory.entries()) {
    check(["text", "tip", "table"].includes(block.type), `theory[${index}]: bad type`, errors);
    if (block.type === "table") {
      check(Array.isArray(block.columns) && block.columns.length >= 2, `theory[${index}]: bad columns`, errors);
      check(Array.isArray(block.rows) && block.rows.length >= 3, `theory[${index}]: need at least 3 rows`, errors);
      for (const row of block.rows ?? []) {
        check(Array.isArray(row) && row.length === block.columns.length, `theory[${index}]: row width mismatch`, errors);
      }
    } else {
      check(typeof block.ru === "string" && block.ru.length > 20, `theory[${index}]: missing ru text`, errors);
    }
  }

  const examples = Array.isArray(lesson.examples) ? lesson.examples : [];
  check(examples.length === 8, `examples: expected 8, got ${examples.length}`, errors);
  for (const [index, example] of examples.entries()) {
    check(typeof example.en === "string" && example.en.length > 0, `example[${index}]: missing en`, errors);
    check(typeof example.ru === "string" && example.ru.length > 0, `example[${index}]: missing ru`, errors);
    check(example.audio === `${id}-ex${index + 1}`, `example[${index}]: audio should be ${id}-ex${index + 1}`, errors);
  }
  check(new Set(examples.map((example) => example.en)).size === examples.length, "examples: duplicate en", errors);

  const dialogue = lesson.dialogue;
  check(Boolean(dialogue) && typeof dialogue === "object", "dialogue: missing", errors);
  const dialogueLines = Array.isArray(dialogue?.lines) ? dialogue.lines : [];
  check(typeof dialogue?.title === "string" && dialogue.title.trim().length > 0, "dialogue: missing title", errors);
  check(dialogueLines.length >= 4 && dialogueLines.length <= 6, `dialogue: expected 4..6 lines, got ${dialogueLines.length}`, errors);
  for (const [index, line] of dialogueLines.entries()) {
    const where = `dialogue line ${index + 1}`;
    check(["anna", "tom"].includes(line?.speaker), `${where}: speaker must be anna or tom`, errors);
    check(typeof line?.en === "string" && line.en.trim().length > 0, `${where}: missing en`, errors);
    check(typeof line?.ru === "string" && line.ru.trim().length > 0, `${where}: missing ru`, errors);
    check(line?.audio === `${id}-dialogue-${index + 1}`, `${where}: audio should be ${id}-dialogue-${index + 1}`, errors);
    if (index > 0) {
      check(line?.speaker !== dialogueLines[index - 1]?.speaker, `${where}: speakers must alternate`, errors);
    }
  }
  check(
    new Set(dialogueLines.map((line) => line?.speaker)).size === 2,
    "dialogue: both anna and tom must speak",
    errors
  );
  check(
    new Set(dialogueLines.map((line) => String(line?.en ?? "").toLowerCase().trim())).size === dialogueLines.length,
    "dialogue: duplicate en lines",
    errors
  );

  const vocab = Array.isArray(lesson.vocab) ? lesson.vocab : [];
  check(vocab.length >= 12 && vocab.length <= 14, `vocab: expected 12..14, got ${vocab.length}`, errors);
  const vocabIds = new Set();
  for (const [index, item] of vocab.entries()) {
    check(typeof item.id === "string" && /^[a-z0-9_]+$/.test(item.id), `vocab[${index}]: id must be lowercase a-z0-9_`, errors);
    check(!vocabIds.has(item.id), `vocab[${index}]: duplicate id ${item.id}`, errors);
    vocabIds.add(item.id);
    check(typeof item.en === "string" && item.en.length > 0, `vocab[${index}]: missing en`, errors);
    check(typeof item.ru === "string" && item.ru.length > 0, `vocab[${index}]: missing ru`, errors);
    check(item.audio === `vocab-${id}-${item.id}`, `vocab[${index}]: audio should be vocab-${id}-${item.id}`, errors);
  }
  check(
    new Set(vocab.map((item) => item.en.toLowerCase().trim())).size === vocab.length,
    "vocab: duplicate en headwords",
    errors
  );

  const exercises = Array.isArray(lesson.exercises) ? lesson.exercises : [];
  check(exercises.length >= 12 && exercises.length <= 13, `exercises: expected 12..13, got ${exercises.length}`, errors);
  const kindCounts = { choice: 0, gap: 0, order: 0, translate: 0, listening: 0 };
  for (const [index, exercise] of exercises.entries()) {
    const where = `exercise ${exercise.id ?? index}`;
    check(exercise.id === `ex${index + 1}`, `${where}: id should be ex${index + 1}`, errors);
    check(["choice", "gap", "order", "translate"].includes(exercise.kind), `${where}: bad kind`, errors);
    check(typeof exercise.topic === "string" && exercise.topic.length > 0, `${where}: missing topic`, errors);
    check(typeof exercise.instruction === "string" && exercise.instruction.length > 0, `${where}: missing instruction`, errors);
    check(typeof exercise.explanation === "string" && exercise.explanation.length > 10, `${where}: missing explanation`, errors);

    if (exercise.kind === "choice") {
      const isListening = Boolean(exercise.audio);
      if (isListening) {
        kindCounts.listening += 1;
        check(exercise.topic === "listening", `${where}: listening topic must be "listening"`, errors);
        check(exercise.audio === `${id}-listen${kindCounts.listening}`, `${where}: audio should be ${id}-listen${kindCounts.listening}`, errors);
        check(typeof exercise.audioText === "string" && exercise.audioText.length > 5, `${where}: missing audioText`, errors);
      } else {
        kindCounts.choice += 1;
      }
      check(Array.isArray(exercise.options) && exercise.options.length === 3, `${where}: need exactly 3 options`, errors);
      check(new Set((exercise.options ?? []).map((option) => String(option).toLowerCase().trim())).size === 3, `${where}: duplicate options`, errors);
      check(Number.isInteger(exercise.answer) && exercise.answer >= 0 && exercise.answer < 3, `${where}: bad answer index`, errors);
      check(typeof exercise.prompt === "string" && exercise.prompt.length > 0, `${where}: missing prompt`, errors);
      if (isListening) {
        const correct = exercise.options?.[exercise.answer] ?? "";
        check(words(correct).join(" ") === words(exercise.audioText ?? "").join(" "), `${where}: correct option must match audioText`, errors);
      }
    }

    if (exercise.kind === "gap") {
      kindCounts.gap += 1;
      check(typeof exercise.prompt === "string" && exercise.prompt.includes("___"), `${where}: gap prompt needs ___`, errors);
      check(Array.isArray(exercise.answers) && exercise.answers.length >= 1 && exercise.answers.every((item) => typeof item === "string" && item.trim()), `${where}: bad answers`, errors);
    }

    if (exercise.kind === "order") {
      kindCounts.order += 1;
      check(Array.isArray(exercise.tokens) && exercise.tokens.length >= 3, `${where}: order needs at least 3 tokens`, errors);
      check(Array.isArray(exercise.answers) && exercise.answers.length >= 1, `${where}: order needs answers`, errors);
      const primary = words(exercise.answers?.[0] ?? "").sort().join(" ");
      const tokens = words((exercise.tokens ?? []).join(" ")).sort().join(" ");
      check(primary === tokens, `${where}: answer words must match tokens`, errors);
      check(typeof exercise.prompt === "string" && exercise.prompt.length > 0, `${where}: missing prompt`, errors);
    }

    if (exercise.kind === "translate") {
      kindCounts.translate += 1;
      check(typeof exercise.promptRu === "string" && exercise.promptRu.length > 2, `${where}: missing promptRu`, errors);
      check(Array.isArray(exercise.answers) && exercise.answers.length >= 1 && exercise.answers.every((item) => typeof item === "string" && item.trim()), `${where}: bad answers`, errors);
    }
  }
  check(kindCounts.listening >= 1, "exercises: need at least one listening exercise", errors);
  check(kindCounts.choice >= 4, `exercises: need at least 4 non-listening choice, got ${kindCounts.choice}`, errors);
  check(kindCounts.gap >= 3, `exercises: need at least 3 gap, got ${kindCounts.gap}`, errors);
  check(kindCounts.order >= 2, `exercises: need at least 2 order, got ${kindCounts.order}`, errors);
  check(kindCounts.translate >= 2, `exercises: need at least 2 translate, got ${kindCounts.translate}`, errors);

  const reading = lesson.reading ?? {};
  check(typeof reading.title === "string" && reading.title.length > 0, "reading: missing title", errors);
  check(reading.audio === `${id}-reading`, `reading: audio should be ${id}-reading`, errors);
  check(Array.isArray(reading.paragraphs) && reading.paragraphs.length >= 3, "reading: need at least 3 paragraphs", errors);
  check(Array.isArray(reading.glossary) && reading.glossary.length >= 3, "reading: need at least 3 glossary items", errors);
  const questions = Array.isArray(reading.questions) ? reading.questions : [];
  check(questions.length === 3, `reading: expected 3 questions, got ${questions.length}`, errors);
  for (const [index, question] of questions.entries()) {
    const where = `reading question ${index + 1}`;
    check(question.id === `rq${index + 1}`, `${where}: id should be rq${index + 1}`, errors);
    check(typeof question.prompt === "string" && question.prompt.length > 0, `${where}: missing prompt`, errors);
    check(Array.isArray(question.options) && question.options.length === 3, `${where}: need 3 options`, errors);
    check(new Set((question.options ?? []).map((option) => String(option).toLowerCase().trim())).size === 3, `${where}: duplicate options`, errors);
    check(Number.isInteger(question.answer) && question.answer >= 0 && question.answer < 3, `${where}: bad answer index`, errors);
    check(typeof question.explanation === "string" && question.explanation.length > 5, `${where}: missing explanation`, errors);
  }

  const audioRefs = [];
  function gather(node) {
    if (!node || typeof node !== "object") return;
    if (Array.isArray(node)) {
      for (const item of node) gather(item);
      return;
    }
    if (typeof node.audio === "string") audioRefs.push(node.audio);
    for (const value of Object.values(node)) gather(value);
  }
  gather(lesson);
  check(new Set(audioRefs).size === audioRefs.length, "duplicate audio ids inside lesson", errors);

  const raw = JSON.stringify(lesson);
  for (const marker of ["TODO", "Lorem ipsum", "будет в уроках", "placeholder"]) {
    check(!raw.includes(marker), `placeholder marker found: ${marker}`, errors);
  }

  if (errors.length) {
    failed += 1;
    console.error(`FAIL ${file} (${id})`);
    for (const error of errors) console.error(`  - ${error}`);
  } else {
    console.log(
      `OK ${id}: theory ${theory.length}, examples ${examples.length}, vocab ${vocab.length}, exercises ${exercises.length} ` +
        `(choice ${kindCounts.choice}, gap ${kindCounts.gap}, order ${kindCounts.order}, translate ${kindCounts.translate}, listening ${kindCounts.listening}), dialogue ${dialogueLines.length}, reading 3, audio ${audioRefs.length}`
    );
  }
}

if (failed) {
  console.error(`\n${failed} lesson(s) failed audit`);
  process.exit(1);
}
console.log("\nAll lessons passed audit");
