import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowRight, CheckCircle2, Clock, RotateCcw, XCircle } from "lucide-react";
import { AudioButton } from "~/components/AudioButton";
import { exams, getExam } from "~/content";
import { formatDuration } from "~/lib/date";
import { correctAnswerText, displayAnswer } from "~/lib/exam";
import { useAppStore } from "~/store/useAppStore";

import type { LevelId } from "~/types";

const NEXT_LEVEL: Record<LevelId, LevelId | null> = {
  A1: "A2",
  A2: "B1",
  B1: "B2",
  B2: null,
};

function ResultPrompt({ prompt }: { prompt: string }) {
  const parts = prompt.split("___");
  return (
    <span>
      {parts.map((part, index) => (
        <span key={index}>
          {part}
          {index < parts.length - 1 ? <span className="blank-slot" /> : null}
        </span>
      ))}
    </span>
  );
}

export function ExamResultScreen() {
  const { attemptId } = useParams();
  const navigate = useNavigate();
  const examAttempts = useAppStore((state) => state.examAttempts);
  const startExam = useAppStore((state) => state.startExam);

  const attempt = examAttempts.find((item) => item.id === attemptId);
  const exam = attempt ? getExam(attempt.examId) : undefined;

  if (!attempt || !exam) {
    return (
      <div className="page">
        <div className="card empty-state">
          <h1>Результат не найден</h1>
          <p className="page-lead">Возможно, прогресс был сброшен или ссылка устарела.</p>
          <Link to="/exams" className="btn primary">К экзаменам</Link>
        </div>
      </div>
    );
  }

  const duration = Math.max(0, Math.round((attempt.finishedAt - attempt.startedAt) / 1000));
  const weakTopics = attempt.topics.filter((topic) => topic.percent < exam.passPercent);
  const recommendations = weakTopics
    .map((topic) => ({ topic, recommendation: exam.recommendations[topic.topic] }))
    .filter((entry) => entry.recommendation);

  const nextLevel = NEXT_LEVEL[attempt.level];
  const nextExam = nextLevel ? exams.find((candidate) => candidate.level === nextLevel) : undefined;

  function handleStartExam(bankId: string) {
    const bank = getExam(bankId);
    if (!bank) return;
    startExam(bank.id, Date.now(), bank.timeLimitSec);
    navigate(`/exam/${bank.id}`);
  }

  return (
    <div className="page result-page">
      <div className="result-hero card">
        <div
          className="score-ring"
          style={{
            background: `conic-gradient(${attempt.passed ? "var(--primary)" : "var(--danger)"} ${attempt.percent}%, var(--line) 0)`,
          }}
        >
          <div className="score-ring-inner">
            <div className="score-value">{attempt.percent}%</div>
            <div className="score-label">{attempt.correct} из {attempt.total}</div>
          </div>
        </div>
        <div className="result-hero-main">
          <div className="eyebrow">{exam.title}</div>
          <h1>{attempt.passed ? "Экзамен сдан!" : "Пока не сдан"}</h1>
          <p className="page-lead">
            {attempt.passed
              ? nextExam
                ? `Уровень ${exam.level} подтверждён. Дальше можно попробовать экзамен ${nextExam.level} или закрыть слабые темы.`
                : `Уровень ${exam.level} подтверждён. Это верхний уровень текущей программы — можно закрыть слабые темы или пересдать экзамен.`
              : `Для зачёта нужно не меньше ${exam.passPercent}% за весь экзамен и не меньше ${exam.sectionMinPercent}% за каждый раздел. Посмотри слабые темы ниже и попробуй ещё раз.`}
          </p>
          {attempt.timedOut ? (
            <div className="warning-note">Время вышло — экзамен завершился автоматически.</div>
          ) : null}
          <div className="meta-row">
            <span className="pill"><Clock size={14} /> Время: {formatDuration(duration)}</span>
            <span className={`pill ${attempt.passed ? "pill-success" : "pill-danger"}`}>
              {attempt.passed ? <CheckCircle2 size={14} /> : <XCircle size={14} />}
              {attempt.passed ? "Уровень засчитан" : "Нужно повторить"}
            </span>
          </div>
        </div>
      </div>

      <section className="card">
        <div className="card-kicker">По разделам</div>
        <h2 className="card-title">Результат по навыкам</h2>
        <div className="section-results">
          {attempt.sections.map((section) => (
            <div key={section.id} className="section-result-row">
              <div className="section-result-head">
                <span>{section.title}</span>
                <span className={section.percent >= exam.sectionMinPercent ? "ok-text" : "bad-text"}>
                  {section.correct} / {section.total} · {section.percent}%
                </span>
              </div>
              <div className="progress-bar">
                <div
                  className={`progress-fill${section.percent < exam.sectionMinPercent ? " danger" : ""}`}
                  style={{ width: `${section.percent}%` }}
                />
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="card">
        <div className="card-kicker">По темам</div>
        <h2 className="card-title">Что знаешь и что подтянуть</h2>
        <div className="topic-results">
          {attempt.topics.map((topic) => (
            <div key={topic.topic} className="topic-row">
              <div className="topic-label">{topic.label}</div>
              <div className="progress-bar">
                <div
                  className={`progress-fill${topic.percent < exam.sectionMinPercent ? " danger" : topic.percent < exam.passPercent ? " warning" : ""}`}
                  style={{ width: `${topic.percent}%` }}
                />
              </div>
              <div className="topic-score">{topic.correct}/{topic.total}</div>
            </div>
          ))}
        </div>
      </section>

      {recommendations.length > 0 ? (
        <section className="card">
          <div className="card-kicker">Что делать дальше</div>
          <h2 className="card-title">Рекомендации по слабым темам</h2>
          <div className="recommendations">
            {recommendations.map(({ topic, recommendation }) => (
              <div key={topic.topic} className="recommendation-row">
                <div>
                  <div className="recommendation-topic">{topic.label} · {topic.percent}%</div>
                  <div className="muted">{recommendation.text}</div>
                </div>
                {recommendation.lessonId ? (
                  <Link to={`/lesson/${recommendation.lessonId}`} className="btn secondary small">
                    Повторить урок <ArrowRight size={15} />
                  </Link>
                ) : null}
              </div>
            ))}
          </div>
        </section>
      ) : null}

      {attempt.wrong.length > 0 ? (
        <section className="card">
          <div className="card-kicker">Разбор</div>
          <h2 className="card-title">Ошибки на экзамене</h2>
          <div className="wrong-list">
            {attempt.wrong.map((entry, index) => (
              <article key={`${entry.item.id}-${index}`} className="wrong-item">
                <div className="wrong-head">
                  <span className="wrong-index">{index + 1}</span>
                  <div className="wrong-prompt">
                    <ResultPrompt prompt={entry.item.prompt} />
                    <div className="wrong-meta">
                      {entry.item.sectionTitle}
                      {entry.item.passage ? ` · ${entry.item.passage.title}` : ""}
                    </div>
                  </div>
                </div>
                <div className="wrong-body">
                  {entry.item.audio ? (
                    <div className="exercise-audio-row">
                      <AudioButton audio={entry.item.audio} label="Прослушать ещё раз" large />
                    </div>
                  ) : null}
                  {entry.item.passage ? (
                    <details className="wrong-passage">
                      <summary>Показать текст «{entry.item.passage.title}»</summary>
                      {entry.item.passage.audio ? (
                        <div className="exercise-audio-row">
                          <AudioButton audio={entry.item.passage.audio} label="Прослушать текст" />
                        </div>
                      ) : null}
                      {entry.item.passage.paragraphs.map((paragraph, paragraphIndex) => (
                        <p key={paragraphIndex}>{paragraph}</p>
                      ))}
                    </details>
                  ) : null}
                  <div className="answer-compare">
                    <div className="answer-box bad">
                      <div className="answer-box-label">Твой ответ</div>
                      <div className="answer-box-value">
                        {displayAnswer(entry.item, entry.yourAnswer)}
                      </div>
                    </div>
                    <div className="answer-box good">
                      <div className="answer-box-label">Правильный ответ</div>
                      <div className="answer-box-value">{correctAnswerText(entry.item)}</div>
                    </div>
                  </div>
                  {entry.item.explanation ? (
                    <div className="feedback-explain">{entry.item.explanation}</div>
                  ) : null}
                </div>
              </article>
            ))}
          </div>
        </section>
      ) : null}

      <div className="result-actions page-actions">
        {attempt.passed && nextExam ? (
          <button
            type="button"
            className="btn primary large"
            onClick={() => handleStartExam(nextExam.id)}
          >
            Попробовать экзамен {nextExam.level} <ArrowRight size={18} />
          </button>
        ) : null}
        {attempt.passed && nextExam ? (
          <button type="button" className="btn secondary large" onClick={() => handleStartExam(exam.id)}>
            <RotateCcw size={18} /> Пересдать экзамен
          </button>
        ) : (
          <button type="button" className="btn primary large" onClick={() => handleStartExam(exam.id)}>
            <RotateCcw size={18} /> Пересдать экзамен
          </button>
        )}
        <Link to="/exams" className="btn secondary large">К экзаменам</Link>
        <Link to="/" className="btn ghost large">На главную</Link>
      </div>
    </div>
  );
}
