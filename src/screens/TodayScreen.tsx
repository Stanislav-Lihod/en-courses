import { Link } from "react-router-dom";
import { ArrowRight, CheckCircle2, Flame, GraduationCap, Layers, RotateCcw, Star, Target } from "lucide-react";
import { exams, getLessonStepCount, getOrderedLessons, getUnitForLesson } from "~/content";
import { dateKey } from "~/lib/date";
import { useAppStore } from "~/store/useAppStore";

export function TodayScreen() {
  const completedLessons = useAppStore((state) => state.completedLessons);
  const lessonSessions = useAppStore((state) => state.lessonSessions);
  const cards = useAppStore((state) => state.cards);
  const errors = useAppStore((state) => state.errors);
  const dailyXp = useAppStore((state) => state.dailyXp);
  const dailyDate = useAppStore((state) => state.dailyDate);
  const dailyGoal = useAppStore((state) => state.dailyGoal);
  const xp = useAppStore((state) => state.xp);
  const streak = useAppStore((state) => state.streak);
  const examAttempts = useAppStore((state) => state.examAttempts);

  const orderedLessons = getOrderedLessons();
  const nextLesson = orderedLessons.find((lesson) => !completedLessons[lesson.id]) ?? null;
  const completedCount = orderedLessons.filter((lesson) => completedLessons[lesson.id]).length;
  const todayXp = dailyDate === dateKey() ? dailyXp : 0;
  const goalPercent = Math.min(100, Math.round((todayXp / dailyGoal) * 100));

  const now = Date.now();
  const dueCards = Object.values(cards).filter((card) => card.dueAt <= now).length;
  const openErrors = errors.filter((entry) => !entry.resolvedAt).length;

  const recommendedExam =
    exams.find(
      (exam) => !examAttempts.some((attempt) => attempt.examId === exam.id && attempt.passed)
    ) ?? exams[exams.length - 1];
  const recommendedAttempts = recommendedExam
    ? examAttempts.filter((attempt) => attempt.examId === recommendedExam.id)
    : [];
  const recommendedPassed = recommendedAttempts.some((attempt) => attempt.passed);
  const bestExamPercent = recommendedAttempts.reduce(
    (best, attempt) => Math.max(best, attempt.percent),
    0
  );
  const passedExamCount = exams.filter((exam) =>
    examAttempts.some((attempt) => attempt.examId === exam.id && attempt.passed)
  ).length;

  const nextInfo = nextLesson ? getUnitForLesson(nextLesson) : undefined;
  const unit = nextInfo?.unit;
  const lessonInUnit = nextLesson && unit ? unit.lessonIds.indexOf(nextLesson.id) + 1 : 0;
  const nextSession = nextLesson ? lessonSessions[nextLesson.id] : undefined;
  const nextTotalSteps = nextLesson ? getLessonStepCount(nextLesson) : 0;

  return (
    <div className="page">
      <header className="page-header">
        <div className="eyebrow">Твой план на сегодня</div>
        <h1>Продолжаем учить английский</h1>
        <p className="page-lead">
          Один новый урок, немного повторений и, если готов, экзамен для проверки уровня.
        </p>
      </header>

      <div className="stat-row">
        <div className="stat-card">
          <div className="stat-icon green"><Target size={20} /></div>
          <div>
            <div className="stat-value">{todayXp} / {dailyGoal} XP</div>
            <div className="stat-label">Цель на сегодня</div>
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-icon orange"><Flame size={20} /></div>
          <div>
            <div className="stat-value">{streak} {streak === 1 ? "день" : "дн."}</div>
            <div className="stat-label">Серия занятий</div>
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-icon blue"><Star size={20} /></div>
          <div>
            <div className="stat-value">{xp} XP</div>
            <div className="stat-label">Всего опыта</div>
          </div>
        </div>
      </div>

      <section className="card daily-card">
        <div className="card-row">
          <div>
            <div className="card-kicker">Цель дня</div>
            <h2 className="card-title">{goalPercent >= 100 ? "Цель выполнена!" : "Немного практики — и готово"}</h2>
          </div>
          <div className="daily-percent">{goalPercent}%</div>
        </div>
        <div className="progress-bar big">
          <div className="progress-fill" style={{ width: `${goalPercent}%` }} />
        </div>
        <div className="muted small-text">
          {todayXp} из {dailyGoal} XP. XP начисляются за уроки, повторения и экзамены.
        </div>
      </section>

      <div className="dashboard-grid">
        <section className="card lesson-cta">
          <div className="card-kicker">
            <Layers size={15} /> {nextLesson && nextInfo ? `${nextInfo.level.id} · ${unit?.title}` : "Курс A1–B2"}
          </div>
          {nextLesson ? (
            <>
              <h2 className="card-title">{nextLesson.title}</h2>
              <p className="card-text">{nextLesson.subtitle}</p>
              <div className="meta-row">
                <span className="pill">{nextLesson.minutes} мин</span>
                <span className="pill">Урок {lessonInUnit} из {unit?.lessonIds.length ?? 4}</span>
                {nextSession ? (
                  <span className="pill">
                    Шаг {Math.min(nextSession.stepIndex + 1, nextTotalSteps)} из {nextTotalSteps}
                  </span>
                ) : null}
              </div>
              <Link to={`/lesson/${nextLesson.id}`} className="btn primary block">
                {nextSession ? "Продолжить урок" : "Начать урок"} <ArrowRight size={18} />
              </Link>
            </>
          ) : (
            <>
              <h2 className="card-title">Все {orderedLessons.length} уроков пройдены!</h2>
              <p className="card-text">
                Отличная работа — программа A1–B2 пройдена целиком. Теперь можно закрепить результат на экзаменах или повторить слова и ошибки.
              </p>
              <Link to="/exams" className="btn primary block">
                Перейти к экзаменам <ArrowRight size={18} />
              </Link>
            </>
          )}
          <div className="lesson-progress-line">
            <div className="progress-bar">
              <div
                className="progress-fill"
                style={{ width: `${Math.round((completedCount / Math.max(1, orderedLessons.length)) * 100)}%` }}
              />
            </div>
            <span className="muted small-text">{completedCount} / {orderedLessons.length} уроков</span>
          </div>
        </section>

        <div className="side-stack">
          <section className="card">
            <div className="card-row">
              <div>
                <div className="card-kicker"><RotateCcw size={15} /> Повторение</div>
                <h2 className="card-title">Слова и ошибки</h2>
              </div>
              <div className="count-badge">{dueCards + openErrors}</div>
            </div>
            <p className="card-text">
              {dueCards + openErrors === 0
                ? "Сейчас всё повторено. Загляни позже или пройди новый урок."
                : `К повторению: ${dueCards} слов и ${openErrors} ошибок.`}
            </p>
            <Link to="/review" className="btn secondary block">
              {dueCards + openErrors === 0 ? "Открыть повторение" : "Повторить сейчас"}
            </Link>
          </section>

          <section className="card">
            <div className="card-row">
              <div>
                <div className="card-kicker"><GraduationCap size={15} /> Экзамен</div>
                <h2 className="card-title">{recommendedExam?.title ?? "Экзамен A1"}</h2>
              </div>
              {recommendedPassed || passedExamCount === exams.length ? (
                <CheckCircle2 className="icon-success" size={26} />
              ) : null}
            </div>
            <p className="card-text">
              {passedExamCount === exams.length
                ? `Все ${exams.length} экзамена сданы. Лучший результат B2: ${bestExamPercent}%.`
                : recommendedPassed
                  ? `Экзамен сдан. Лучший результат: ${bestExamPercent}%.`
                  : bestExamPercent > 0
                    ? `Лучшая попытка: ${bestExamPercent}%. Можно попробовать ещё раз.`
                    : `Проверь, знаешь ли ты уровень ${recommendedExam?.level ?? "A1"} целиком, даже до прохождения всех уроков.`}
            </p>
            <Link to="/exams" className="btn secondary block">
              {passedExamCount === exams.length ? "Посмотреть результаты" : "Открыть экзамен"}
            </Link>
          </section>
        </div>
      </div>
    </div>
  );
}
