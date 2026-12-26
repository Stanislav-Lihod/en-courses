import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, ArrowRight, Clock, Flag, X } from "lucide-react";
import { AudioButton } from "~/components/AudioButton";
import { getExam } from "~/content";
import { formatDuration } from "~/lib/date";
import { generateExam, gradeExam } from "~/lib/exam";
import { useAppStore } from "~/store/useAppStore";

function ExamPrompt({ prompt }: { prompt: string }) {
  const parts = prompt.split("___");
  return (
    <div className="exercise-prompt">
      {parts.map((part, index) => (
        <span key={index}>
          {part}
          {index < parts.length - 1 ? <span className="blank-slot" /> : null}
        </span>
      ))}
    </div>
  );
}

export function ExamScreen() {
  const { examId } = useParams();
  const navigate = useNavigate();
  const exam = examId ? getExam(examId) : undefined;

  const activeExam = useAppStore((state) => state.activeExam);
  const setExamAnswer = useAppStore((state) => state.setExamAnswer);
  const startExam = useAppStore((state) => state.startExam);
  const finishExam = useAppStore((state) => state.finishExam);

  const [index, setIndex] = useState(0);
  const [remaining, setRemaining] = useState(0);
  const [confirmFinish, setConfirmFinish] = useState(false);
  const finishedRef = useRef(false);
  const sectionRef = useRef<string | null>(null);

  const isCurrentExam = Boolean(exam && activeExam && activeExam.examId === exam.id);
  const seed = activeExam?.seed;

  const generated = useMemo(() => {
    if (!exam || !activeExam || activeExam.examId !== exam.id) return null;
    return generateExam(exam, activeExam.seed);
  }, [exam, activeExam?.examId, seed]);

  const items = generated?.items ?? [];
  const currentItem = items[index];
  const answers = activeExam?.answers ?? {};
  const answeredCount = items.filter((item) => {
    const value = answers[item.id];
    return value !== undefined && value !== "";
  }).length;

  const submit = useCallback(
    (timedOut: boolean) => {
      if (finishedRef.current || !exam) return;
      const current = useAppStore.getState().activeExam;
      if (!current || current.examId !== exam.id) return;
      finishedRef.current = true;
      const variant = generateExam(exam, current.seed);
      const finishedAt = Date.now();
      const attempt = gradeExam(exam, variant, current.answers, {
        startedAt: current.startedAt,
        finishedAt,
        timedOut,
        attemptId: `attempt-${finishedAt}`,
      });
      finishExam(attempt, attempt.passed ? 30 : 10);
      navigate(`/exam-result/${attempt.id}`, { replace: true });
    },
    [exam, finishExam, navigate]
  );

  useEffect(() => {
    if (!activeExam || !exam || activeExam.examId !== exam.id) return;
    const tick = () => {
      const left = Math.max(0, Math.ceil((activeExam.deadlineAt - Date.now()) / 1000));
      setRemaining(left);
      if (left <= 0) submit(true);
    };
    tick();
    const timer = window.setInterval(tick, 500);
    return () => window.clearInterval(timer);
  }, [activeExam?.deadlineAt, activeExam?.examId, exam, submit]);

  const currentSection = currentItem?.section ?? null;

  useEffect(() => {
    if (!currentSection) return;
    if (sectionRef.current !== null && sectionRef.current !== currentSection) {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
    sectionRef.current = currentSection;
  }, [currentSection]);

  if (!exam) {
    return (
      <div className="page">
        <div className="card empty-state">
          <h1>Экзамен не найден</h1>
          <Link to="/exams" className="btn primary">К экзаменам</Link>
        </div>
      </div>
    );
  }

  if (!isCurrentExam || !generated) {
    return (
      <div className="page">
        <div className="card empty-state">
          <div className="exam-icon"><Clock size={28} /></div>
          <h1>Экзамен не запущен</h1>
          <p className="page-lead">Таймер начнётся сразу после нажатия кнопки. На весь экзамен даётся {Math.round(exam.timeLimitSec / 60)} минут.</p>
          <button
            type="button"
            className="btn primary large"
            onClick={() => startExam(exam.id, Date.now(), exam.timeLimitSec)}
          >
            Начать экзамен
          </button>
          <Link to="/exams" className="btn ghost">Вернуться к экзаменам</Link>
        </div>
      </div>
    );
  }

  const unansweredCount = items.length - answeredCount;
  const isLast = index === items.length - 1;
  const currentAnswer = currentItem ? answers[currentItem.id] ?? "" : "";

  return (
    <div className="exam-page">
      <div className="exam-topbar">
        <Link to="/exams" className="icon-btn" aria-label="Выйти из экзамена">
          <ArrowLeft size={20} />
        </Link>
        <div className="exam-topbar-title">
          <div className="eyebrow">{exam.title}</div>
          <div className="exam-topbar-sub">{currentItem?.sectionTitle} · вопрос {index + 1} из {items.length}</div>
        </div>
        <div className={`exam-timer${remaining <= 60 ? " warning" : ""}`}>
          <Clock size={18} /> {formatDuration(remaining)}
        </div>
      </div>

      <div className="exam-layout">
        <aside className="exam-nav card">
          <div className="exam-nav-title">Вопросы</div>
          <div className="exam-dots">
            {items.map((item, itemIndex) => {
              const value = answers[item.id];
              const answered = value !== undefined && value !== "";
              return (
                <button
                  key={item.id}
                  type="button"
                  className={`exam-dot${itemIndex === index ? " current" : ""}${answered ? " answered" : ""}`}
                  onClick={() => setIndex(itemIndex)}
                >
                  {itemIndex + 1}
                </button>
              );
            })}
          </div>
          <div className="exam-nav-legend muted small-text">
            Отвечено: {answeredCount} из {items.length}
          </div>
          <button type="button" className="btn secondary small block" onClick={() => setConfirmFinish(true)}>
            <Flag size={15} /> Завершить экзамен
          </button>
        </aside>

        <div className="exam-main">
          <div className="progress-bar big">
            <div
              className="progress-fill"
              style={{ width: `${Math.round(((index + 1) / items.length) * 100)}%` }}
            />
          </div>

          {currentItem?.passage ? (
            <div className="card reading-card exam-passage">
              <div className="card-row">
                <div>
                  <div className="card-kicker">{currentItem.sectionTitle}</div>
                  <h2 className="card-title">{currentItem.passage.title}</h2>
                </div>
                {currentItem.passage.audio ? <AudioButton audio={currentItem.passage.audio} label="Прослушать" /> : null}
              </div>
              {currentItem.passage.paragraphs.map((paragraph, paragraphIndex) => (
                <p key={paragraphIndex}>{paragraph}</p>
              ))}
            </div>
          ) : null}

          {currentItem?.section === "listening" && currentItem.audio ? (
            <div className="exercise-audio-row">
              <AudioButton audio={currentItem.audio} label="Прослушать запись" large />
            </div>
          ) : null}

          <div className="card exam-question">
            <div className="exam-question-hint">
              {currentItem.kind === "gap" ? "Впиши пропущенное слово." : "Выбери один вариант ответа."}
            </div>
            <ExamPrompt prompt={currentItem.prompt} />

            {currentItem.kind === "choice" ? (
              <div className="options">
                {(currentItem.options ?? []).map((option, optionIndex) => {
                  const selected = currentAnswer === String(optionIndex);
                  return (
                    <button
                      key={optionIndex}
                      type="button"
                      className={`option-btn${selected ? " selected" : ""}`}
                      onClick={() => setExamAnswer(currentItem.id, String(optionIndex))}
                    >
                      <span className="option-letter">{String.fromCharCode(65 + optionIndex)}</span>
                      <span>{option}</span>
                    </button>
                  );
                })}
              </div>
            ) : (
              <input
                className="text-input"
                value={currentAnswer}
                onChange={(event) => setExamAnswer(currentItem.id, event.target.value)}
                placeholder="Впиши слово…"
                autoComplete="off"
                autoCapitalize="off"
                spellCheck={false}
              />
            )}
          </div>

          <div className="exam-footer">
            <button
              type="button"
              className="btn secondary"
              disabled={index === 0}
              onClick={() => setIndex((value) => Math.max(0, value - 1))}
            >
              <ArrowLeft size={17} /> Назад
            </button>

            {isLast ? (
              <button type="button" className="btn primary" onClick={() => setConfirmFinish(true)}>
                Завершить экзамен <Flag size={17} />
              </button>
            ) : (
              <button type="button" className="btn primary" onClick={() => setIndex((value) => Math.min(items.length - 1, value + 1))}>
                Далее <ArrowRight size={17} />
              </button>
            )}
          </div>
        </div>
      </div>

      {confirmFinish ? (
        <div className="modal-backdrop" role="presentation">
          <div className="modal-card" role="dialog" aria-modal="true" aria-label="Завершить экзамен">
            <button type="button" className="icon-btn modal-close" onClick={() => setConfirmFinish(false)} aria-label="Закрыть">
              <X size={20} />
            </button>
            <div className="eyebrow">Завершение экзамена</div>
            <h2>Завершить экзамен?</h2>
            <p className="card-text">
              {unansweredCount > 0
                ? `Без ответа осталось вопросов: ${unansweredCount}. Они будут засчитаны как ошибки.`
                : "Ты ответил на все вопросы. Ответы отправятся на проверку."}
            </p>
            <div className="result-actions">
              <button type="button" className="btn primary" onClick={() => submit(false)}>
                Завершить
              </button>
              <button type="button" className="btn ghost" onClick={() => setConfirmFinish(false)}>
                Вернуться к вопросам
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
