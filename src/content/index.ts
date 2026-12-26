import courseJson from "./course.json";
import type { CourseIndex, ExamBank, Lesson } from "~/types";

const lessonModules = import.meta.glob<Lesson>("./lessons/*.json", {
  eager: true,
  import: "default",
});

const examModules = import.meta.glob<ExamBank>("./exams/*.json", {
  eager: true,
  import: "default",
});

export const course = courseJson as unknown as CourseIndex;

export const lessons: Lesson[] = Object.values(lessonModules);

export const exams: ExamBank[] = Object.values(examModules).sort((a, b) => {
  const order = ["A1", "A2", "B1", "B2"];
  return order.indexOf(a.level) - order.indexOf(b.level);
});

export const lessonMap = new Map(lessons.map((lesson) => [lesson.id, lesson]));

export const examMap = new Map(exams.map((exam) => [exam.id, exam]));

export function getLesson(id: string): Lesson | undefined {
  return lessonMap.get(id);
}

export function getExam(id: string): ExamBank | undefined {
  return examMap.get(id);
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
  return 4 + lesson.theory.length + lesson.exercises.length + lesson.reading.questions.length;
}

export function getUnitForLesson(lesson: Lesson) {
  for (const level of course.levels) {
    for (const unit of level.units) {
      if (unit.id === lesson.unitId) return { level, unit };
    }
  }
  return undefined;
}
