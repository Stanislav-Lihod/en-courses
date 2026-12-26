import { useEffect } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowRight, Check, Circle, Clock, GraduationCap, Lock, Play } from "lucide-react";
import { course, getExam, getLesson, getLessonStepCount } from "~/content";
import { useAppStore } from "~/store/useAppStore";

export function CourseScreen() {
  const { levelId } = useParams();
  const navigate = useNavigate();
  const completedLessons = useAppStore((state) => state.completedLessons);
  const lessonSessions = useAppStore((state) => state.lessonSessions);
  const examAttempts = useAppStore((state) => state.examAttempts);
  const courseLevel = useAppStore((state) => state.courseLevel);
  const setCourseLevel = useAppStore((state) => state.setCourseLevel);

  const totalLessons = course.levels.reduce(
    (total, level) => total + level.units.reduce((sum, unit) => sum + unit.lessonIds.length, 0),
    0
  );
  const totalUnits = course.levels.reduce((total, level) => total + level.units.length, 0);

  function getDefaultLevelId() {
    const remembered = course.levels.find((level) => level.id === courseLevel);
    if (remembered) return remembered.id;
    const next = course.levels.find((level) =>
      level.units.some((unit) => unit.lessonIds.some((lessonId) => !completedLessons[lessonId]))
    );
    return next?.id ?? course.levels[course.levels.length - 1]?.id ?? "";
  }

  const requestedId = levelId?.toUpperCase();
  const level =
    course.levels.find((item) => item.id === requestedId) ??
    course.levels.find((item) => item.id === getDefaultLevelId()) ??
    course.levels[0];
  const resolvedLevelId = level?.id;

  useEffect(() => {
    if (!resolvedLevelId) return;
    if (levelId !== resolvedLevelId) {
      navigate(`/course/${resolvedLevelId}`, { replace: true });
    }
    if (courseLevel !== resolvedLevelId) {
      setCourseLevel(resolvedLevelId);
    }
  }, [resolvedLevelId, levelId, courseLevel, navigate, setCourseLevel]);

  useEffect(() => {
    if (resolvedLevelId) window.scrollTo(0, 0);
  }, [resolvedLevelId]);

  if (!level) return null;

  const levelLessonIds = level.units.flatMap((unit) => unit.lessonIds);
  const doneInLevel = levelLessonIds.filter((lessonId) => completedLessons[lessonId]).length;
  const levelPercent = levelLessonIds.length
    ? Math.round((doneInLevel / levelLessonIds.length) * 100)
    : 0;

  function renderExamRow(examId: string) {
    const exam = getExam(examId);
    if (!exam) return null;
    const attempts = examAttempts.filter((attempt) => attempt.examId === exam.id);
    const passed = attempts.some((attempt) => attempt.passed);
    const bestPercent = attempts.reduce((best, attempt) => Math.max(best, attempt.percent), 0);

    return (
      <div className={`exam-row${passed ? " passed" : ""}`}>
        <div className="exam-row-icon"><GraduationCap size={22} /></div>
        <div className="exam-row-main">
          <div className="lesson-row-title">{exam.title}</div>
          <div className="lesson-row-sub">
            {passed
              ? `Сдан · лучший результат ${bestPercent}%`
              : attempts.length > 0
                ? `Попыток: ${attempts.length}, лучший результат ${bestPercent}%`
                : `${Math.round(exam.timeLimitSec / 60)} минут · проверка грамматики, чтения и аудирования`}
          </div>
        </div>
        <Link to="/exams" className="btn secondary small">
          {attempts.length > 0 ? "Открыть" : "Попробовать"}
        </Link>
      </div>
    );
  }

  return (
    <div className="page">
      <header className="page-header">
        <div className="eyebrow">Программа курса</div>
        <h1>Карта курса</h1>
        <p className="page-lead">
          {course.levels.length} уровня, {totalUnits} юнитов и {totalLessons} уроков: от первых фраз до сложной грамматики B2.
          Выберите уровень — его юниты, уроки и экзамен откроются на отдельной странице. Экзамен доступен сразу.
        </p>
      </header>

      <nav className="level-jump" aria-label="Уровни курса">
        <span className="level-jump-label">Уровень:</span>
        {course.levels.map((item) => {
          const active = item.id === level.id;
          return (
            <Link
              key={item.id}
              to={`/course/${item.id}`}
              replace
              className={`level-jump-btn${active ? " active" : ""}`}
              aria-current={active ? "page" : undefined}
            >
              {item.id}
            </Link>
          );
        })}
      </nav>

      <div className="levels">
        {!level.available ? (
          <section className="level-block locked">
            <div className="level-head">
              <div>
                <div className="level-title">{level.title}</div>
                <div className="muted">{level.subtitle}</div>
              </div>
              <span className="badge muted-badge"><Lock size={14} /> Уроки скоро</span>
            </div>
            {level.examId ? renderExamRow(level.examId) : null}
          </section>
        ) : (
          <section className="level-block">
            <div className="level-head">
              <div>
                <div className="level-title">{level.title}</div>
                <div className="muted">{level.subtitle}</div>
              </div>
              <span className="badge green-badge">
                {doneInLevel === levelLessonIds.length ? "Пройдено" : "Доступно"}
              </span>
            </div>

            <div className="level-progress">
              <div className="progress-bar">
                <div className="progress-fill" style={{ width: `${levelPercent}%` }} />
              </div>
              <span className="muted small-text">
                {level.units.length} юнита · {doneInLevel} из {levelLessonIds.length} уроков
              </span>
            </div>

            {level.units.map((unit) => (
              <div key={unit.id} className="unit-card">
                <div className="unit-head">
                  <div>
                    <h2>{unit.title}</h2>
                    <p className="muted">{unit.description}</p>
                  </div>
                </div>

                <div className="lesson-list">
                  {unit.lessonIds.map((lessonId, index) => {
                    const lessonItem = getLesson(lessonId);
                    if (!lessonItem) return null;
                    const completion = completedLessons[lessonId];
                    const done = Boolean(completion);
                    const session = lessonSessions[lessonId];
                    const totalSteps = getLessonStepCount(lessonItem);

                    return (
                      <Link
                        key={lessonId}
                        to={`/lesson/${lessonId}`}
                        className={`lesson-row${done ? " done" : session ? " in-progress" : ""}`}
                      >
                        <div className="lesson-index">
                          {done ? <Check size={19} /> : <span>{index + 1}</span>}
                        </div>
                        <div className="lesson-row-main">
                          <div className="lesson-row-title">{lessonItem.title}</div>
                          <div className="lesson-row-sub">{lessonItem.subtitle}</div>
                          <div className="lesson-row-meta">
                            <span><Clock size={13} /> {lessonItem.minutes} мин</span>
                            {done ? (
                              <span className="done-text">Пройден · {completion.bestCorrect}/{completion.total}</span>
                            ) : session ? (
                              <span className="in-progress-text">
                                <Play size={12} /> В процессе · шаг {Math.min(session.stepIndex + 1, totalSteps)} из {totalSteps}
                              </span>
                            ) : (
                              <span className="todo-text"><Circle size={12} /> Не пройден</span>
                            )}
                          </div>
                        </div>
                        <ArrowRight size={18} className="lesson-row-arrow" />
                      </Link>
                    );
                  })}
                </div>

                {unit.examId ? renderExamRow(unit.examId) : null}
              </div>
            ))}

            {level.examId ? renderExamRow(level.examId) : null}
          </section>
        )}
      </div>
    </div>
  );
}
