import { useRef, useState } from "react";
import { Link } from "react-router-dom";
import { AlertTriangle, Download, RefreshCw, Upload } from "lucide-react";
import { exams, getOrderedLessons } from "~/content";
import { dateKey, formatDateTime } from "~/lib/date";
import {
  extractSnapshot,
  parseSnapshot,
  useAppStore,
} from "~/store/useAppStore";

export function ProgressScreen() {
  const xp = useAppStore((state) => state.xp);
  const streak = useAppStore((state) => state.streak);
  const bestStreak = useAppStore((state) => state.bestStreak);
  const dailyGoal = useAppStore((state) => state.dailyGoal);
  const completedLessons = useAppStore((state) => state.completedLessons);
  const cards = useAppStore((state) => state.cards);
  const errors = useAppStore((state) => state.errors);
  const examAttempts = useAppStore((state) => state.examAttempts);

  const setDailyGoal = useAppStore((state) => state.setDailyGoal);
  const resetProgress = useAppStore((state) => state.resetProgress);
  const importProgress = useAppStore((state) => state.importProgress);

  const [message, setMessage] = useState<{ kind: "ok" | "bad"; text: string } | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const orderedLessons = getOrderedLessons();
  const doneLessons = orderedLessons.filter((lesson) => completedLessons[lesson.id]).length;
  const now = Date.now();
  const cardList = Object.values(cards);
  const dueCards = cardList.filter((card) => card.dueAt <= now).length;
  const learnedCards = cardList.filter((card) => card.reps >= 2).length;
  const openErrors = errors.filter((entry) => !entry.resolvedAt);
  const resolvedErrors = errors.length - openErrors.length;
  const passedExamCount = exams.filter((exam) =>
    examAttempts.some((attempt) => attempt.examId === exam.id && attempt.passed)
  ).length;

  function handleExport() {
    const snapshot = extractSnapshot(useAppStore.getState());
    const payload = { app: "english-course", version: 1, progress: snapshot };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `english-course-progress-${dateKey()}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    setMessage({ kind: "ok", text: "Файл с прогрессом сохранён." });
  }

  async function handleImportFile(file: File) {
    try {
      const raw = JSON.parse(await file.text());
      const candidate = raw && typeof raw === "object" && "progress" in raw ? raw.progress : raw;
      const snapshot = parseSnapshot(candidate);
      if (!snapshot) {
        setMessage({ kind: "bad", text: "Не удалось прочитать файл: это не резервная копия прогресса." });
        return;
      }
      importProgress(snapshot);
      setMessage({ kind: "ok", text: "Прогресс загружен из файла." });
    } catch {
      setMessage({ kind: "bad", text: "Файл повреждён или имеет неверный формат." });
    }
  }

  return (
    <div className="page">
      <header className="page-header">
        <div className="eyebrow">Статистика и настройки</div>
        <h1>Прогресс</h1>
        <p className="page-lead">
          Всё хранится локально в этом браузере. Прогресс на каждом устройстве свой — сохраняй резервную копию, если хочешь перенести его.
        </p>
      </header>

      <div className="stat-row four">
        <div className="stat-card">
          <div className="stat-icon blue">XP</div>
          <div>
            <div className="stat-value">{xp}</div>
            <div className="stat-label">Всего опыта</div>
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-icon orange">🔥</div>
          <div>
            <div className="stat-value">{streak}</div>
            <div className="stat-label">Серия дней · рекорд {bestStreak}</div>
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-icon green">✓</div>
          <div>
            <div className="stat-value">{doneLessons} / {orderedLessons.length}</div>
            <div className="stat-label">Пройдено уроков</div>
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-icon purple">{passedExamCount}/{exams.length}</div>
          <div>
            <div className="stat-value">{passedExamCount > 0 ? "Есть сданные" : "Пока нет"}</div>
            <div className="stat-label">Экзамены сданы · попыток: {examAttempts.length}</div>
          </div>
        </div>
      </div>

      <div className="dashboard-grid">
        <section className="card">
          <div className="card-kicker">Повторение слов</div>
          <h2 className="card-title">Словарь и интервалы</h2>
          <div className="progress-bar big">
            <div
              className="progress-fill"
              style={{
                width: `${cardList.length ? Math.round((learnedCards / cardList.length) * 100) : 0}%`,
              }}
            />
          </div>
          <p className="card-text">
            В словаре {cardList.length} слов. К повторению сейчас: {dueCards}. Закреплено (2+ повторения): {learnedCards}.
          </p>
          <Link to="/review" className="btn secondary block">Открыть повторение</Link>
        </section>

        <section className="card">
          <div className="card-kicker">Цель на день</div>
          <h2 className="card-title">Сколько XP в день</h2>
          <div className="goal-options">
            {[30, 50, 80, 120].map((goal) => (
              <button
                key={goal}
                type="button"
                className={`goal-btn${dailyGoal === goal ? " active" : ""}`}
                onClick={() => setDailyGoal(goal)}
              >
                {goal} XP
              </button>
            ))}
          </div>
          <p className="card-text">
            Один урок даёт около 40–50 XP, повторения — по 1–2 XP за задание, экзамен — 10–30 XP. Цель можно менять в любой момент.
          </p>
        </section>
      </div>

      <section className="card">
        <div className="card-kicker">Ошибки</div>
        <h2 className="card-title">Тетрадь ошибок</h2>
        <p className="card-text">
          Открытых ошибок: {openErrors.length}, исправлено: {resolvedErrors}. Они возвращаются в разделе «Повторение».
        </p>
        {openErrors.length > 0 ? (
          <div className="errors-list">
            {openErrors.slice(0, 8).map((entry) => (
              <div key={entry.id} className="error-row">
                <AlertTriangle size={17} />
                <div>
                  <div className="error-lesson">{entry.lessonTitle}</div>
                  <div className="muted small-text">
                    {"prompt" in entry.exercise
                      ? entry.exercise.prompt
                      : "promptRu" in entry.exercise
                        ? entry.exercise.promptRu
                        : ""}
                    {" · "}твой ответ: {entry.yourAnswer}
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <p className="muted">Ошибок пока нет — отлично!</p>
        )}
      </section>

      <section className="card">
        <div className="card-kicker">Экзамены</div>
        <h2 className="card-title">История попыток</h2>
        {examAttempts.length === 0 ? (
          <p className="muted">Экзаменов пока не было. Попробовать можно в любой момент.</p>
        ) : (
          <div className="attempts-list">
            {examAttempts.map((attempt) => (
              <Link key={attempt.id} to={`/exam-result/${attempt.id}`} className="attempt-row">
                <span>{formatDateTime(attempt.finishedAt)}</span>
                <span className={`badge ${attempt.passed ? "green-badge" : "muted-badge"}`}>
                  {attempt.percent}% · {attempt.passed ? "сдан" : "не сдан"}
                </span>
              </Link>
            ))}
          </div>
        )}
        <Link to="/exams" className="btn secondary block">К экзаменам</Link>
      </section>

      <section className="card">
        <div className="card-kicker">Данные</div>
        <h2 className="card-title">Резервная копия прогресса</h2>
        <p className="card-text">
          Скачай файл с прогрессом или загрузи его на другом устройстве. Активная попытка экзамена в копию не входит.
        </p>
        {message ? (
          <div className={`inline-message ${message.kind}`}>{message.text}</div>
        ) : null}
        <div className="backup-actions">
          <button type="button" className="btn secondary" onClick={handleExport}>
            <Download size={17} /> Скачать прогресс
          </button>
          <button type="button" className="btn secondary" onClick={() => fileInputRef.current?.click()}>
            <Upload size={17} /> Загрузить прогресс
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            className="hidden-input"
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (file) void handleImportFile(file);
              event.target.value = "";
            }}
          />
        </div>

        <div className="danger-zone">
          {confirmReset ? (
            <div className="reset-confirm">
              <div>
                <strong>Сбросить весь прогресс?</strong>
                <div className="muted small-text">Уроки, слова, ошибки и результаты экзаменов будут удалены без возможности отмены.</div>
              </div>
              <div className="result-actions">
                <button
                  type="button"
                  className="btn danger"
                  onClick={() => {
                    resetProgress();
                    setConfirmReset(false);
                    setMessage({ kind: "ok", text: "Прогресс сброшен." });
                  }}
                >
                  Да, сбросить
                </button>
                <button type="button" className="btn ghost" onClick={() => setConfirmReset(false)}>
                  Отмена
                </button>
              </div>
            </div>
          ) : (
            <button type="button" className="btn ghost" onClick={() => setConfirmReset(true)}>
              <RefreshCw size={16} /> Сбросить прогресс
            </button>
          )}
        </div>
      </section>
    </div>
  );
}
