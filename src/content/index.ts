import courseJson from "./course.json";
import type { CourseIndex, ExamBank, Lesson, StandaloneDialogue } from "~/types";

const lessonModules = import.meta.glob<Lesson>("./lessons/*.json", {
  eager: true,
  import: "default",
});

const examModules = import.meta.glob<ExamBank>("./exams/*.json", {
  eager: true,
  import: "default",
});

const dialogueModules = import.meta.glob<StandaloneDialogue>("./dialogues/*.json", {
  eager: true,
  import: "default",
});

export const course = courseJson as unknown as CourseIndex;

export const lessons: Lesson[] = Object.values(lessonModules);

const levelOrder = ["A1", "A2", "B1", "B2"];

export const exams: ExamBank[] = Object.values(examModules).sort((a, b) => {
  return levelOrder.indexOf(a.level) - levelOrder.indexOf(b.level);
});

export const dialogues: StandaloneDialogue[] = Object.values(dialogueModules).sort((a, b) => {
  const byLevel = levelOrder.indexOf(a.level) - levelOrder.indexOf(b.level);
  return byLevel !== 0 ? byLevel : a.order - b.order;
});

export const lessonMap = new Map(lessons.map((lesson) => [lesson.id, lesson]));

export const examMap = new Map(exams.map((exam) => [exam.id, exam]));

export const dialogueMap = new Map(dialogues.map((dialogue) => [dialogue.id, dialogue]));

export function getLesson(id: string): Lesson | undefined {
  return lessonMap.get(id);
}

export function getExam(id: string): ExamBank | undefined {
  return examMap.get(id);
}

export function getDialogue(id: string): StandaloneDialogue | undefined {
  return dialogueMap.get(id);
}

export function getOrderedLessons(): Lesson[] {
  const result: Lesson[] = [];
  for (const level of course.levels) {
    for (const unit of level.units) {
      for (const lessonId of unit.lessonIds) {
        const lesson = lessonMap.get(lessonId);
        if (lesson) result.push(lesson);
      }
    }
  }
  return result;
}

export function getLessonStepCount(lesson: Lesson): number {
  return (
    4 +
    lesson.theory.length +
    (lesson.dialogue ? 1 : 0) +
    lesson.exercises.length +
    lesson.reading.questions.length
  );
}

export function getUnitForLesson(lesson: Lesson) {
  for (const level of course.levels) {
    for (const unit of level.units) {
      if (unit.id === lesson.unitId) return { level, unit };
    }
  }
  return undefined;
}
