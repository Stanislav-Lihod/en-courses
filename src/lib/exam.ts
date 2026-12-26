import { checkTextAnswer } from "./answerCheck";
import { mulberry32, shuffle } from "./date";
import type {
  ExamAttempt,
  ExamBank,
  ExamItem,
  ExamQuestion,
  ExamSectionId,
  ExamSectionResult,
  ExamTopicResult,
  ExamWrongAnswer,
  GeneratedExam,
} from "~/types";

function asExamItem(
  question: ExamQuestion,
  section: ExamSectionId,
  sectionTitle: string,
  passage?: ExamItem["passage"]
): ExamItem {
  return { ...question, section, sectionTitle, passage };
}

function shuffleChoice(question: ExamQuestion, random: () => number): ExamQuestion {
  if (question.kind !== "choice" || !question.options || question.answer === undefined) {
    return question;
  }
  const order = shuffle(
    question.options.map((_, index) => index),
    random
  );
  const options = order.map((index) => question.options![index]);
  const answer = order.indexOf(question.answer);
  return { ...question, options, answer };
}

export function generateExam(bank: ExamBank, seed: number): GeneratedExam {
  const random = mulberry32(seed);
  const items: ExamItem[] = [];

  const grammarTitle = bank.sections.grammar.title;
  const grammar = shuffle(bank.sections.grammar.items, random).slice(
    0,
    bank.sections.grammar.pick
  );
  for (const source of grammar) {
    items.push(asExamItem(shuffleChoice(source, random), "grammar", grammarTitle));
  }

  const readingTitle = bank.sections.reading.title;
  const passages = shuffle(bank.sections.reading.passages, random).slice(
    0,
    bank.sections.reading.pick
  );
  for (const passage of passages) {
    for (const source of passage.questions) {
      items.push(
        asExamItem(shuffleChoice(source, random), "reading", readingTitle, {
          id: passage.id,
          title: passage.title,
          paragraphs: passage.paragraphs,
          audio: passage.audio,
        })
      );
    }
  }

  const listeningTitle = bank.sections.listening.title;
  const listening = shuffle(bank.sections.listening.items, random).slice(
    0,
    bank.sections.listening.pick
  );
  for (const source of listening) {
    items.push(asExamItem(shuffleChoice(source, random), "listening", listeningTitle));
  }

  return { seed, items };
}

export function isExamAnswerCorrect(item: ExamItem, value: string | undefined): boolean {
  if (value === undefined) return false;

  if (item.kind === "choice") {
    return Number(value) === item.answer;
  }

  return checkTextAnswer(value, item.answers ?? []).correct;
}

export function correctAnswerText(item: ExamItem): string {
  if (item.kind === "choice") {
    const index = item.answer ?? 0;
    return item.options?.[index] ?? "";
  }
  return item.answers?.[0] ?? "";
}

export function displayAnswer(item: ExamItem, value: string | undefined): string {
  if (value === undefined || value === "") return "Нет ответа";
  if (item.kind === "choice") {
    return item.options?.[Number(value)] ?? "Нет ответа";
  }
  return value;
}

export function gradeExam(
  bank: ExamBank,
  exam: GeneratedExam,
  answers: Record<string, string>,
  meta: { startedAt: number; finishedAt: number; timedOut: boolean; attemptId: string }
): ExamAttempt {
  const sectionMap = new Map<ExamSectionId, ExamSectionResult>();
  const topicMap = new Map<string, ExamTopicResult>();
  const wrong: ExamWrongAnswer[] = [];
  let correctCount = 0;

  for (const item of exam.items) {
    const value = answers[item.id];
    const correct = isExamAnswerCorrect(item, value);
    if (correct) correctCount += 1;

    if (!correct) {
      wrong.push({ item, yourAnswer: value ?? "" });
    }

    const existingSection = sectionMap.get(item.section);
    if (existingSection) {
      existingSection.total += 1;
      if (correct) existingSection.correct += 1;
    } else {
      sectionMap.set(item.section, {
        id: item.section,
        title: item.sectionTitle,
        correct: correct ? 1 : 0,
        total: 1,
        percent: 0,
      });
    }

    const topicLabel = bank.topics[item.topic] ?? item.topic;
    const existingTopic = topicMap.get(item.topic);
    if (existingTopic) {
      existingTopic.total += 1;
      if (correct) existingTopic.correct += 1;
    } else {
      topicMap.set(item.topic, {
        topic: item.topic,
        label: topicLabel,
        correct: correct ? 1 : 0,
        total: 1,
        percent: 0,
      });
    }
  }

  const sections = [...sectionMap.values()].map((section) => ({
    ...section,
    percent: section.total ? Math.round((section.correct / section.total) * 100) : 0,
  }));

  const topics = [...topicMap.values()]
    .map((topic) => ({
      ...topic,
      percent: topic.total ? Math.round((topic.correct / topic.total) * 100) : 0,
    }))
    .sort((a, b) => a.percent - b.percent);

  const total = exam.items.length;
  const percent = total ? Math.round((correctCount / total) * 100) : 0;
  const passed =
    percent >= bank.passPercent && sections.every((section) => section.percent >= bank.sectionMinPercent);

  return {
    id: meta.attemptId,
    examId: bank.id,
    level: bank.level,
    seed: exam.seed,
    startedAt: meta.startedAt,
    finishedAt: meta.finishedAt,
    timedOut: meta.timedOut,
    total,
    correct: correctCount,
    percent,
    passed,
    sections,
    topics,
    wrong,
  };
}
