import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const contentDir = path.join(root, "src/content");
const audioDir = path.join(root, "public/audio");
const errors = [];
const warnings = [];

function readJson(relative) {
  return JSON.parse(fs.readFileSync(path.join(contentDir, relative), "utf8"));
}

function fail(message) {
  errors.push(message);
}

function checkExercise(prefix, exercise) {
  if (!exercise.id) fail(`${prefix}: missing id`);
  if (!exercise.topic) fail(`${prefix}/${exercise.id}: missing topic`);
  if (!exercise.kind) fail(`${prefix}/${exercise.id}: missing kind`);

  if (exercise.kind === "choice") {
    if (!Array.isArray(exercise.options) || exercise.options.length < 2) {
      fail(`${prefix}/${exercise.id}: choice needs at least 2 options`);
    }
    if (
      typeof exercise.answer !== "number" ||
      exercise.answer < 0 ||
      exercise.answer >= (exercise.options?.length ?? 0)
    ) {
      fail(`${prefix}/${exercise.id}: answer index out of range`);
    }
    if (!exercise.prompt) fail(`${prefix}/${exercise.id}: missing prompt`);
  }

  if (exercise.kind === "gap") {
    if (!exercise.prompt?.includes("___")) {
      fail(`${prefix}/${exercise.id}: gap prompt must include ___`);
    }
    if (!Array.isArray(exercise.answers) || !exercise.answers.length) {
      fail(`${prefix}/${exercise.id}: gap needs answers`);
    }
  }

  if (exercise.kind === "order") {
    if (!Array.isArray(exercise.tokens) || exercise.tokens.length < 2) {
      fail(`${prefix}/${exercise.id}: order needs tokens`);
    }
    if (!Array.isArray(exercise.answers) || !exercise.answers.length) {
      fail(`${prefix}/${exercise.id}: order needs answers`);
    }
  }

  if (exercise.kind === "translate") {
    if (!exercise.promptRu) fail(`${prefix}/${exercise.id}: translate needs promptRu`);
    if (!Array.isArray(exercise.answers) || !exercise.answers.length) {
      fail(`${prefix}/${exercise.id}: translate needs answers`);
    }
  }
}

const course = readJson("course.json");

const lessonFiles = fs
  .readdirSync(path.join(contentDir, "lessons"))
  .filter((file) => file.endsWith(".json"))
  .sort();

const lessons = lessonFiles.map((file) => ({
  file,
  lesson: readJson(`lessons/${file}`),
}));

const lessonIds = new Set();
for (const { file, lesson } of lessons) {
  const prefix = `lesson/${lesson.id ?? file}`;
  if (!lesson.id) fail(`${file}: missing id`);
  if (lessonIds.has(lesson.id)) fail(`duplicate lesson id ${lesson.id}`);
  lessonIds.add(lesson.id);
  if (!lesson.title) fail(`${prefix}: missing title`);
  if (!Array.isArray(lesson.theory) || !lesson.theory.length) fail(`${prefix}: missing theory`);
  if (!Array.isArray(lesson.examples) || !lesson.examples.length) fail(`${prefix}: missing examples`);
  if (!Array.isArray(lesson.vocab) || !lesson.vocab.length) fail(`${prefix}: missing vocab`);
  if (!Array.isArray(lesson.exercises) || !lesson.exercises.length) fail(`${prefix}: missing exercises`);

  const vocabIds = new Set();
  for (const item of lesson.vocab ?? []) {
    if (!item.id || !item.en || !item.ru) fail(`${prefix}: invalid vocab item`);
    if (vocabIds.has(item.id)) fail(`${prefix}: duplicate vocab id ${item.id}`);
    vocabIds.add(item.id);
  }

  const exerciseIds = new Set();
  for (const exercise of lesson.exercises ?? []) {
    if (exerciseIds.has(exercise.id)) fail(`${prefix}: duplicate exercise id ${exercise.id}`);
    exerciseIds.add(exercise.id);
    checkExercise(prefix, exercise);
  }

  if (!lesson.reading) {
    fail(`${prefix}: missing reading`);
  } else {
    if (!Array.isArray(lesson.reading.paragraphs) || !lesson.reading.paragraphs.length) {
      fail(`${prefix}: reading has no paragraphs`);
    }
    for (const question of lesson.reading.questions ?? []) {
      checkExercise(`${prefix}/reading`, { kind: "choice", topic: "reading", ...question });
    }
  }
}

const examFiles = fs
  .readdirSync(path.join(contentDir, "exams"))
  .filter((file) => file.endsWith(".json"))
  .sort();

const exams = examFiles.map((file) => ({
  file,
  exam: readJson(`exams/${file}`),
}));

const examIds = new Set();
for (const { file, exam } of exams) {
  const prefix = `exam/${exam.id ?? file}`;
  if (!exam.id) fail(`${file}: missing id`);
  if (examIds.has(exam.id)) fail(`duplicate exam id ${exam.id}`);
  examIds.add(exam.id);

  const topics = exam.topics ?? {};
  const recommendations = exam.recommendations ?? {};
  const questionIds = new Set();

  function checkExamItem(item, where) {
    if (questionIds.has(item.id)) fail(`${prefix}: duplicate question id ${item.id}`);
    questionIds.add(item.id);
    checkExercise(where, item);
    if (!(item.topic in topics)) fail(`${where}/${item.id}: unknown topic ${item.topic}`);
    if (!(item.topic in recommendations)) {
      fail(`${where}/${item.id}: no recommendation for topic ${item.topic}`);
    }
    if (item.audio && !item.audioText) fail(`${where}/${item.id}: audio without audioText`);
  }

  const grammar = exam.sections?.grammar;
  const reading = exam.sections?.reading;
  const listening = exam.sections?.listening;

  if (!grammar || !reading || !listening) {
    fail(`${prefix}: missing sections`);
    continue;
  }

  if (grammar.pick > grammar.items.length) {
    fail(`${prefix}: grammar pick ${grammar.pick} > bank ${grammar.items.length}`);
  }
  for (const item of grammar.items) checkExamItem(item, `${prefix}/grammar`);

  if (reading.pick > reading.passages.length) {
    fail(`${prefix}: reading pick ${reading.pick} > passages ${reading.passages.length}`);
  }
  for (const passage of reading.passages) {
    if (!passage.title || !Array.isArray(passage.paragraphs) || !passage.questions?.length) {
      fail(`${prefix}: invalid reading passage ${passage.id}`);
    }
    for (const item of passage.questions ?? []) {
      checkExamItem(item, `${prefix}/reading/${passage.id}`);
    }
  }

  if (listening.pick > listening.items.length) {
    fail(`${prefix}: listening pick ${listening.pick} > bank ${listening.items.length}`);
  }
  for (const item of listening.items) {
    checkExamItem(item, `${prefix}/listening`);
    if (!item.audio) fail(`${prefix}/listening/${item.id}: missing audio`);
  }

  for (const [topic, recommendation] of Object.entries(recommendations)) {
    if (recommendation.lessonId && !lessonIds.has(recommendation.lessonId)) {
      fail(`${prefix}: recommendation for ${topic} references unknown lesson ${recommendation.lessonId}`);
    }
  }

  const readingCount = reading.pick * (reading.passages[0]?.questions.length ?? 0);
  if (grammar.pick + readingCount + listening.pick <= 0) fail(`${prefix}: empty exam`);
}

const courseLessonIds = new Set();
for (const level of course.levels) {
  if (level.examId && !examIds.has(level.examId)) {
    fail(`course: unknown exam ${level.examId} in level ${level.id}`);
  }
  for (const unit of level.units) {
    for (const [index, lessonId] of unit.lessonIds.entries()) {
      if (!lessonIds.has(lessonId)) {
        fail(`course: unknown lesson ${lessonId} in ${unit.id}`);
        continue;
      }
      if (courseLessonIds.has(lessonId)) fail(`course: duplicate lesson ${lessonId}`);
      courseLessonIds.add(lessonId);
      const lesson = lessons.find((entry) => entry.lesson.id === lessonId)?.lesson;
      if (lesson) {
        if (lesson.level !== level.id) {
          fail(`course: lesson ${lessonId} has level ${lesson.level}, expected ${level.id}`);
        }
        if (lesson.unitId !== unit.id) {
          fail(`course: lesson ${lessonId} has unitId ${lesson.unitId}, expected ${unit.id}`);
        }
        if (lesson.order !== index + 1) {
          fail(`course: lesson ${lessonId} has order ${lesson.order}, expected ${index + 1} in ${unit.id}`);
        }
      }
    }
    if (unit.examId && !examIds.has(unit.examId)) {
      fail(`course: unknown exam ${unit.examId} in ${unit.id}`);
    }
  }
}

for (const lessonId of lessonIds) {
  if (!courseLessonIds.has(lessonId)) {
    fail(`course: lesson ${lessonId} is not referenced in course.json`);
  }
}

const allRefs = new Set();
function gather(node) {
  if (!node || typeof node !== "object") return;
  if (Array.isArray(node)) {
    for (const item of node) gather(item);
    return;
  }
  if (typeof node.audio === "string") allRefs.add(node.audio);
  for (const value of Object.values(node)) gather(value);
}
gather(lessons.map(({ lesson }) => lesson));
gather(exams.map(({ exam }) => exam));

const missingAudio = [...allRefs].filter(
  (id) => !fs.existsSync(path.join(audioDir, `${id}.m4a`))
);

if (missingAudio.length) {
  warnings.push(`Missing audio files (${missingAudio.length}): ${missingAudio.slice(0, 8).join(", ")}`);
}

if (warnings.length) {
  for (const warning of warnings) console.warn(`warning: ${warning}`);
}
if (errors.length) {
  for (const error of errors) console.error(`error: ${error}`);
  process.exit(1);
}

const totalLessons = lessons.length;
const totalExamItems = exams.reduce((sum, { exam }) => {
  const g = exam.sections.grammar.items.length;
  const r = exam.sections.reading.passages.reduce((acc, passage) => acc + passage.questions.length, 0);
  const l = exam.sections.listening.items.length;
  return sum + g + r + l;
}, 0);

console.log(
  `Content OK: ${course.levels.length} levels, ${totalLessons} lessons, ${exams.length} exams, ${totalExamItems} exam bank items, ${allRefs.size} audio refs`
);
