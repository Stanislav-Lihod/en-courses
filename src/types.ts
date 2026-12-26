export type LevelId = "A1" | "A2" | "B1" | "B2";

export interface TheoryTextBlock {
  type: "text";
  ru: string;
}

export interface TheoryTipBlock {
  type: "tip";
  title?: string;
  ru: string;
}

export interface TheoryTableBlock {
  type: "table";
  title?: string;
  columns: string[];
  rows: string[][];
}

export type TheoryBlock = TheoryTextBlock | TheoryTipBlock | TheoryTableBlock;

export interface Example {
  en: string;
  ru: string;
  audio?: string;
}

export interface VocabItem {
  id: string;
  en: string;
  ru: string;
  audio?: string;
}

export interface ChoiceExercise {
  kind: "choice";
  id: string;
  topic: string;
  instruction?: string;
  prompt: string;
  options: string[];
  answer: number;
  explanation?: string;
  audio?: string;
  audioText?: string;
  translation?: string;
}

export interface GapExercise {
  kind: "gap";
  id: string;
  topic: string;
  instruction?: string;
  prompt: string;
  answers: string[];
  explanation?: string;
  translation?: string;
}

export interface OrderExercise {
  kind: "order";
  id: string;
  topic: string;
  instruction?: string;
  prompt: string;
  tokens: string[];
  answers: string[];
  explanation?: string;
}

export interface TranslateExercise {
  kind: "translate";
  id: string;
  topic: string;
  instruction?: string;
  promptRu: string;
  answers: string[];
  explanation?: string;
}

export type Exercise = ChoiceExercise | GapExercise | OrderExercise | TranslateExercise;

export interface ReadingQuestion {
  id: string;
  prompt: string;
  options: string[];
  answer: number;
  explanation?: string;
}

export interface GlossaryItem {
  en: string;
  ru: string;
}

export interface Reading {
  title: string;
  paragraphs: string[];
  audio?: string;
  glossary: GlossaryItem[];
  questions: ReadingQuestion[];
}

export type DialogueSpeaker = "anna" | "tom";

export interface DialogueLine {
  speaker: DialogueSpeaker;
  en: string;
  ru: string;
  audio: string;
}

export interface DialogueScript {
  title: string;
  lines: DialogueLine[];
}

export interface StandaloneDialogue {
  id: string;
  level: LevelId;
  order: number;
  title: string;
  subtitle: string;
  description: string;
  minutes: number;
  lines: DialogueLine[];
}

export interface Lesson {
  id: string;
  level: LevelId;
  unitId: string;
  order: number;
  title: string;
  subtitle: string;
  description: string;
  minutes: number;
  goals: string[];
  theory: TheoryBlock[];
  examples: Example[];
  dialogue?: DialogueScript;
  vocab: VocabItem[];
  exercises: Exercise[];
  reading: Reading;
}

export interface CourseUnit {
  id: string;
  title: string;
  description: string;
  lessonIds: string[];
  examId?: string;
}

export interface CourseLevel {
  id: LevelId;
  title: string;
  subtitle: string;
  available: boolean;
  examId?: string;
  units: CourseUnit[];
}

export interface CourseIndex {
  levels: CourseLevel[];
}

export type ExamSectionId = "grammar" | "reading" | "listening";

export interface ExamQuestion {
  id: string;
  kind: "choice" | "gap";
  topic: string;
  prompt: string;
  options?: string[];
  answer?: number;
  answers?: string[];
  explanation?: string;
  audio?: string;
  audioText?: string;
}

export interface ExamPassage {
  id: string;
  title: string;
  paragraphs: string[];
  audio?: string;
  questions: ExamQuestion[];
}

export interface ExamBank {
  id: string;
  level: LevelId;
  title: string;
  description: string;
  rules: string[];
  timeLimitSec: number;
  passPercent: number;
  sectionMinPercent: number;
  topics: Record<string, string>;
  recommendations: Record<string, { text: string; lessonId?: string }>;
  sections: {
    grammar: {
      title: string;
      pick: number;
      items: ExamQuestion[];
    };
    reading: {
      title: string;
      pick: number;
      passages: ExamPassage[];
    };
    listening: {
      title: string;
      pick: number;
      items: ExamQuestion[];
    };
  };
}

export interface ExamItem extends ExamQuestion {
  section: ExamSectionId;
  sectionTitle: string;
  passage?: {
    id: string;
    title: string;
    paragraphs: string[];
    audio?: string;
  };
}

export interface GeneratedExam {
  seed: number;
  items: ExamItem[];
}

export interface ExamSectionResult {
  id: ExamSectionId;
  title: string;
  correct: number;
  total: number;
  percent: number;
}

export interface ExamTopicResult {
  topic: string;
  label: string;
  correct: number;
  total: number;
  percent: number;
}

export interface ExamWrongAnswer {
  item: ExamItem;
  yourAnswer: string;
}

export interface ExamAttempt {
  id: string;
  examId: string;
  level: LevelId;
  seed: number;
  startedAt: number;
  finishedAt: number;
  timedOut: boolean;
  total: number;
  correct: number;
  percent: number;
  passed: boolean;
  sections: ExamSectionResult[];
  topics: ExamTopicResult[];
  wrong: ExamWrongAnswer[];
}

export interface ActiveExam {
  examId: string;
  seed: number;
  startedAt: number;
  deadlineAt: number;
  answers: Record<string, string>;
}

export type SrsGrade = "again" | "hard" | "good" | "easy";

export interface SrsCard {
  id: string;
  lessonId: string;
  en: string;
  ru: string;
  audio?: string;
  dueAt: number;
  interval: number;
  ease: number;
  reps: number;
  lapses: number;
  lastReviewedAt?: number;
}

export interface ErrorEntry {
  id: string;
  lessonId: string;
  lessonTitle: string;
  topic: string;
  exercise: Exercise;
  yourAnswer: string;
  createdAt: number;
  resolvedAt?: number;
  attempts: number;
}

export interface LessonCompletion {
  completedAt: number;
  bestCorrect: number;
  total: number;
  attempts: number;
}

export interface LessonSession {
  stepIndex: number;
  results: Record<string, boolean>;
  updatedAt: number;
  revision?: number;
}

export interface ProgressSnapshot {
  xp: number;
  streak: number;
  bestStreak: number;
  lastActiveDate: string | null;
  dailyXp: number;
  dailyDate: string | null;
  dailyGoal: number;
  completedLessons: Record<string, LessonCompletion>;
  lessonSessions: Record<string, LessonSession>;
  cards: Record<string, SrsCard>;
  errors: ErrorEntry[];
  examAttempts: ExamAttempt[];
}
