import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { dateKey, previousDateKey } from "~/lib/date";
import type {
  ActiveExam,
  ErrorEntry,
  ExamAttempt,
  Exercise,
  LessonCompletion,
  ProgressSnapshot,
  SrsCard,
  SrsGrade,
  VocabItem,
} from "~/types";

const STORAGE_KEY = "english-course-v1";
const DAY_MS = 24 * 60 * 60 * 1000;

interface CompleteLessonInput {
  lessonId: string;
  vocab: VocabItem[];
  correct: number;
  total: number;
  xp: number;
}

interface AppState extends ProgressSnapshot {
  activeExam: ActiveExam | null;
  courseLevel: string | null;
  addXp: (amount: number) => void;
  setDailyGoal: (goal: number) => void;
  setCourseLevel: (levelId: string) => void;
  completeLesson: (input: CompleteLessonInput) => void;
  saveLessonSession: (
    lessonId: string,
    session: { stepIndex: number; results: Record<string, boolean> }
  ) => void;
  clearLessonSession: (lessonId: string) => void;
  recordError: (input: {
    lessonId: string;
    lessonTitle: string;
    exercise: Exercise;
    yourAnswer: string;
  }) => void;
  resolveError: (errorId: string) => void;
  retryErrorWrong: (errorId: string, yourAnswer: string) => void;
  gradeCard: (cardId: string, grade: SrsGrade) => void;
  startExam: (examId: string, seed: number, timeLimitSec: number) => void;
  setExamAnswer: (questionId: string, value: string) => void;
  clearActiveExam: () => void;
  finishExam: (attempt: ExamAttempt, xp: number) => void;
  resetProgress: () => void;
  importProgress: (snapshot: ProgressSnapshot) => void;
}

function xpUpdate(state: ProgressSnapshot, amount: number): Partial<ProgressSnapshot> {
  const today = dateKey();
  const isNewDay = state.lastActiveDate !== today;
  const streak = isNewDay
    ? state.lastActiveDate === previousDateKey()
      ? state.streak + 1
      : 1
    : state.streak;
  const dailyXp = state.dailyDate === today ? state.dailyXp : 0;

  return {
    xp: state.xp + amount,
    streak,
    bestStreak: Math.max(state.bestStreak, streak),
    lastActiveDate: today,
    dailyXp: dailyXp + amount,
    dailyDate: today,
  };
}

function scheduleCard(card: SrsCard, grade: SrsGrade, now: number): SrsCard {
  if (grade === "again") {
    return {
      ...card,
      dueAt: now + 5 * 60 * 1000,
      interval: 0,
      ease: Math.max(1.3, card.ease - 0.2),
      reps: card.reps + 1,
      lapses: card.lapses + 1,
      lastReviewedAt: now,
    };
  }

  if (grade === "hard") {
    const interval = card.reps === 0 ? 1 : Math.max(1, Math.round(card.interval * 1.5));
    return {
      ...card,
      dueAt: now + interval * DAY_MS,
      interval,
      ease: Math.max(1.3, card.ease - 0.15),
      reps: card.reps + 1,
      lastReviewedAt: now,
    };
  }

  if (grade === "good") {
    const interval = card.reps === 0 ? 1 : Math.max(1, Math.round(card.interval * card.ease));
    return {
      ...card,
      dueAt: now + interval * DAY_MS,
      interval,
      reps: card.reps + 1,
      lastReviewedAt: now,
    };
  }

  const interval = card.reps === 0 ? 2 : Math.max(2, Math.round(card.interval * card.ease * 1.3));
  return {
    ...card,
    dueAt: now + interval * DAY_MS,
    interval,
    ease: Math.min(3, card.ease + 0.15),
    reps: card.reps + 1,
    lastReviewedAt: now,
  };
}

const initialProgress: ProgressSnapshot = {
  xp: 0,
  streak: 0,
  bestStreak: 0,
  lastActiveDate: null,
  dailyXp: 0,
  dailyDate: null,
  dailyGoal: 50,
  completedLessons: {},
  lessonSessions: {},
  cards: {},
  errors: [],
  examAttempts: [],
};

export const useAppStore = create<AppState>()(
  persist(
    (set, get) => ({
      ...initialProgress,
      activeExam: null,
      courseLevel: null,

      addXp: (amount) => {
        set((state) => xpUpdate(state, amount));
      },

      setDailyGoal: (goal) => {
        set({ dailyGoal: Math.max(10, Math.min(300, Math.round(goal))) });
      },

      setCourseLevel: (levelId) => {
        if (get().courseLevel !== levelId) set({ courseLevel: levelId });
      },

      completeLesson: ({ lessonId, vocab, correct, total, xp }) => {
        const state = get();
        const now = Date.now();
        const existing = state.completedLessons[lessonId];

        const completedLessons: Record<string, LessonCompletion> = {
          ...state.completedLessons,
          [lessonId]: existing
            ? {
                ...existing,
                completedAt: now,
                bestCorrect: Math.max(existing.bestCorrect, correct),
                total,
                attempts: existing.attempts + 1,
              }
            : { completedAt: now, bestCorrect: correct, total, attempts: 1 },
        };

        const cards: Record<string, SrsCard> = { ...state.cards };
        for (const item of vocab) {
          const cardId = `${lessonId}:${item.id}`;
          if (!cards[cardId]) {
            cards[cardId] = {
              id: cardId,
              lessonId,
              en: item.en,
              ru: item.ru,
              audio: item.audio,
              dueAt: now,
              interval: 0,
              ease: 2.3,
              reps: 0,
              lapses: 0,
            };
          }
        }

        const lessonSessions = { ...state.lessonSessions };
        delete lessonSessions[lessonId];

        if (existing) {
          set({ completedLessons, cards, lessonSessions });
        } else {
          set({ completedLessons, cards, lessonSessions, ...xpUpdate(state, xp) });
        }
      },

      saveLessonSession: (lessonId, session) => {
        set((state) => ({
          lessonSessions: {
            ...state.lessonSessions,
            [lessonId]: {
              stepIndex: session.stepIndex,
              results: session.results,
              updatedAt: Date.now(),
              revision: 2,
            },
          },
        }));
      },

      clearLessonSession: (lessonId) => {
        set((state) => {
          if (!(lessonId in state.lessonSessions)) return state;
          const lessonSessions = { ...state.lessonSessions };
          delete lessonSessions[lessonId];
          return { lessonSessions };
        });
      },

      recordError: ({ lessonId, lessonTitle, exercise, yourAnswer }) => {
        const id = `${lessonId}:${exercise.id}`;
        set((state) => {
          const existing = state.errors.find((entry) => entry.id === id);
          if (existing) {
            return {
              errors: state.errors.map((entry) =>
                entry.id === id
                  ? {
                      ...entry,
                      exercise,
                      yourAnswer,
                      createdAt: Date.now(),
                      resolvedAt: undefined,
                      attempts: entry.attempts + 1,
                    }
                  : entry
              ),
            };
          }

          const entry: ErrorEntry = {
            id,
            lessonId,
            lessonTitle,
            topic: exercise.topic,
            exercise,
            yourAnswer,
            createdAt: Date.now(),
            attempts: 1,
          };
          return { errors: [entry, ...state.errors] };
        });
      },

      resolveError: (errorId) => {
        const state = get();
        const errors = state.errors.map((entry) =>
          entry.id === errorId
            ? { ...entry, resolvedAt: Date.now(), attempts: entry.attempts + 1 }
            : entry
        );
        set({ errors, ...xpUpdate(state, 2) });
      },

      retryErrorWrong: (errorId, yourAnswer) => {
        set((state) => ({
          errors: state.errors.map((entry) =>
            entry.id === errorId
              ? {
                  ...entry,
                  yourAnswer,
                  resolvedAt: undefined,
                  attempts: entry.attempts + 1,
                  createdAt: Date.now(),
                }
              : entry
          ),
        }));
      },

      gradeCard: (cardId, grade) => {
        set((state) => {
          const card = state.cards[cardId];
          if (!card) return state;
          const now = Date.now();
          const updated = scheduleCard(card, grade, now);
          const base = {
            cards: { ...state.cards, [cardId]: updated },
          };
          if (grade === "again") return base;
          return { ...base, ...xpUpdate(state, 1) };
        });
      },

      startExam: (examId, seed, timeLimitSec) => {
        const now = Date.now();
        set({
          activeExam: {
            examId,
            seed,
            startedAt: now,
            deadlineAt: now + timeLimitSec * 1000,
            answers: {},
          },
        });
      },

      setExamAnswer: (questionId, value) => {
        set((state) => {
          if (!state.activeExam) return state;
          return {
            activeExam: {
              ...state.activeExam,
              answers: { ...state.activeExam.answers, [questionId]: value },
            },
          };
        });
      },

      clearActiveExam: () => {
        set({ activeExam: null });
      },

      finishExam: (attempt, xp) => {
        const state = get();
        set({
          examAttempts: [attempt, ...state.examAttempts],
          activeExam: null,
          ...(xp > 0 ? xpUpdate(state, xp) : {}),
        });
      },

      resetProgress: () => {
        set({ ...initialProgress, activeExam: null });
      },

      importProgress: (snapshot) => {
        set({
          xp: snapshot.xp,
          streak: snapshot.streak,
          bestStreak: snapshot.bestStreak,
          lastActiveDate: snapshot.lastActiveDate,
          dailyXp: snapshot.dailyXp,
          dailyDate: snapshot.dailyDate,
          dailyGoal: snapshot.dailyGoal,
          completedLessons: snapshot.completedLessons,
          lessonSessions: snapshot.lessonSessions ?? {},
          cards: snapshot.cards,
          errors: snapshot.errors,
          examAttempts: snapshot.examAttempts,
          activeExam: null,
        });
      },
    }),
    {
      name: STORAGE_KEY,
      version: 1,
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({
        xp: state.xp,
        streak: state.streak,
        bestStreak: state.bestStreak,
        lastActiveDate: state.lastActiveDate,
        dailyXp: state.dailyXp,
        dailyDate: state.dailyDate,
        dailyGoal: state.dailyGoal,
        completedLessons: state.completedLessons,
        lessonSessions: state.lessonSessions,
        cards: state.cards,
        errors: state.errors,
        examAttempts: state.examAttempts,
        activeExam: state.activeExam,
        courseLevel: state.courseLevel,
      }),
    }
  )
);

export function extractSnapshot(state: AppState): ProgressSnapshot {
  return {
    xp: state.xp,
    streak: state.streak,
    bestStreak: state.bestStreak,
    lastActiveDate: state.lastActiveDate,
    dailyXp: state.dailyXp,
    dailyDate: state.dailyDate,
    dailyGoal: state.dailyGoal,
    completedLessons: state.completedLessons,
    lessonSessions: state.lessonSessions,
    cards: state.cards,
    errors: state.errors,
    examAttempts: state.examAttempts,
  };
}

export function parseSnapshot(raw: unknown): ProgressSnapshot | null {
  if (!raw || typeof raw !== "object") return null;
  const data = raw as Partial<ProgressSnapshot>;

  if (
    typeof data.xp !== "number" ||
    typeof data.streak !== "number" ||
    !data.completedLessons ||
    typeof data.completedLessons !== "object" ||
    !data.cards ||
    typeof data.cards !== "object" ||
    !Array.isArray(data.errors) ||
    !Array.isArray(data.examAttempts)
  ) {
    return null;
  }

  return {
    xp: data.xp,
    streak: data.streak,
    bestStreak: typeof data.bestStreak === "number" ? data.bestStreak : data.streak,
    lastActiveDate: typeof data.lastActiveDate === "string" ? data.lastActiveDate : null,
    dailyXp: typeof data.dailyXp === "number" ? data.dailyXp : 0,
    dailyDate: typeof data.dailyDate === "string" ? data.dailyDate : null,
    dailyGoal: typeof data.dailyGoal === "number" ? data.dailyGoal : 50,
    completedLessons: data.completedLessons,
    lessonSessions:
      data.lessonSessions && typeof data.lessonSessions === "object" ? data.lessonSessions : {},
    cards: data.cards,
    errors: data.errors,
    examAttempts: data.examAttempts,
  };
}
