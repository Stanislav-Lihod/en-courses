import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, ArrowRight, CheckCircle2, Clock, ListChecks, RotateCcw, Sparkles } from "lucide-react";
import { AudioButton } from "~/components/AudioButton";
import { DialoguePlayer } from "~/components/DialoguePlayer";
import { ExerciseCard, type ExerciseResult } from "~/components/ExerciseCard";
import { TheoryBlocks } from "~/components/TheoryBlocks";
import { getLesson, getOrderedLessons, getUnitForLesson } from "~/content";
import { useAppStore } from "~/store/useAppStore";
import type { ChoiceExercise, Exercise, LessonSession, TheoryBlock } from "~/types";

const SESSION_REVISION = 2;

function migrateSession(session: LessonSession | null, dialogueIndex: number | null): LessonSession | null {
  if (!session || session.revision === SESSION_REVISION || dialogueIndex === null) return session;
  const results: Record<string, boolean> = {};
  for (const [key, value] of Object.entries(session.results)) {
    const index = Number(key);
    results[Number.isInteger(index) && index >= dialogueIndex ? String(index + 1) : key] = value;
  }
  return {
    ...session,
    stepIndex: session.stepIndex >= dialogueIndex ? session.stepIndex + 1 : session.stepIndex,
    results,
    revision: SESSION_REVISION,
  };
}

type LessonStep =
  | { type: "intro" }
  | { type: "theory"; block: TheoryBlock; index: number; total: number }
  | { type: "examples" }
  | { type: "dialogue" }
  | { type: "exercise"; exercise: Exercise; isReading: boolean }
  | { type: "reading" }
  | { type: "result" };

export function LessonScreen() {
  const { lessonId } = useParams();
  return <LessonView key={lessonId ?? "missing"} lessonId={lessonId ?? ""} />;
}

function LessonView({ lessonId }: { lessonId: string }) {
  const lesson = lessonId ? getLesson(lessonId) : undefined;

  const completedLessons = useAppStore((state) => state.completedLessons);
  const completeLesson = useAppStore((state) => state.completeLesson);
  const recordError = useAppStore((state) => state.recordError);
  const saveLessonSession = useAppStore((state) => state.saveLessonSession);
  const clearLessonSession = useAppStore((state) => state.clearLessonSession);

  const steps = useMemo<LessonStep[]>(() => {
    if (!lesson) return [];
    const result: LessonStep[] = [{ type: "intro" }];
    lesson.theory.forEach((block, index) => {
      result.push({ type: "theory", block, index, total: lesson.theory.length });
    });
    result.push({ type: "examples" });
    if (lesson.dialogue) result.push({ type: "dialogue" });
    for (const exercise of lesson.exercises) {
      result.push({ type: "exercise", exercise, isReading: false });
    }
    result.push({ type: "reading" });
    for (const question of lesson.reading.questions) {
      const readingExercise: ChoiceExercise = {
        kind: "choice",
        id: `reading-${question.id}`,
        topic: "reading",
        prompt: question.prompt,
        options: question.options,
        answer: question.answer,
        explanation: question.explanation,
      };
      result.push({ type: "exercise", exercise: readingExercise, isReading: true });
    }
    result.push({ type: "result" });
    return result;
  }, [lesson]);

  const dialogueIndex = lesson?.dialogue ? lesson.theory.length + 2 : null;
  const savedSessionRef = useRef<LessonSession | null>(
    migrateSession(useAppStore.getState().lessonSessions[lessonId] ?? null, dialogueIndex)
  );
  const savedSession = savedSessionRef.current;
  const lastRestorableIndex = Math.max(0, steps.length - 2);
  const [stepIndex, setStepIndex] = useState(() =>
    savedSession ? Math.min(Math.max(0, savedSession.stepIndex), lastRestorableIndex) : 0
  );
  const [results, setResults] = useState<Record<string, boolean>>(() => savedSession?.results ?? {});
  const [reward, setReward] = useState(0);
  const [confirmRestart, setConfirmRestart] = useState(false);
  const finished = useRef(false);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, [stepIndex]);

  if (!lesson) {
    return (
      <div className="page">
        <div className="card empty-state">
          <h1>Урок не найден</h1>
          <Link to="/course" className="btn primary">К курсу</Link>
        </div>
      </div>
    );
  }

  const correctCount = Object.values(results).filter(Boolean).length;
  const current = steps[stepIndex];
  const totalExercises = lesson.exercises.length + lesson.reading.questions.length;
  const unitInfo = getUnitForLesson(lesson);
  const ordered = getOrderedLessons();
  const currentOrderIndex = ordered.findIndex((item) => item.id === lesson.id);
  const nextLesson = currentOrderIndex >= 0 ? ordered[currentOrderIndex + 1] : undefined;
  const progressPercent = Math.round((stepIndex / Math.max(1, steps.length - 1)) * 100);

  function persistSession(nextIndex: number, nextResults: Record<string, boolean>) {
    saveLessonSession(lessonId, { stepIndex: nextIndex, results: nextResults });
  }

  function finishLesson() {
    if (finished.current || !lesson) return;
    finished.current = true;
    const isFirst = !completedLessons[lesson.id];
    const earned = isFirst ? 20 + correctCount * 2 : 0;
    completeLesson({
      lessonId: lesson.id,
      vocab: lesson.vocab,
      correct: correctCount,
      total: totalExercises,
      xp: earned,
    });
    clearLessonSession(lesson.id);
    setReward(earned);
    setStepIndex(steps.length - 1);
  }

  function goNext() {
    if (stepIndex >= steps.length - 2) {
      finishLesson();
      return;
    }
    const nextIndex = stepIndex + 1;
    persistSession(nextIndex, results);
    setStepIndex(nextIndex);
  }

  function handleExerciseResult(step: number, exercise: Exercise, result: ExerciseResult) {
    const nextResults = { ...results, [String(step)]: result.correct };
    setResults(nextResults);
    if (!result.correct) {
      recordError({
        lessonId: lesson!.id,
        lessonTitle: lesson!.title,
        exercise,
        yourAnswer: result.displayYour,
      });
    }
    persistSession(stepIndex, nextResults);
  }

  function restartLesson() {
    clearLessonSession(lessonId);
    setStepIndex(0);
    setResults({});
    setReward(0);
    finished.current = false;
    setConfirmRestart(false);
  }

  const wrongCount = totalExercises - correctCount;
  const accuracy = totalExercises ? Math.round((correctCount / totalExercises) * 100) : 0;

  return (
    <div className="lesson-page">
      <div className="lesson-topbar">
        <Link to="/course" className="icon-btn" aria-label="Назад к курсу">
          <ArrowLeft size={20} />
        </Link>
        <div className="progress-bar lesson-progress">
          <div className="progress-fill" style={{ width: `${progressPercent}%` }} />
        </div>
        <div className="lesson-step-label">{Math.min(stepIndex + 1, steps.length)} / {steps.length}</div>
        {stepIndex > 0 && current.type !== "result" ? (
          <button
            type="button"
            className="icon-btn"
            aria-label="Начать урок заново"
            title="Начать урок заново"
            onClick={() => setConfirmRestart(true)}
          >
            <RotateCcw size={18} />
          </button>
        ) : null}
      </div>

      <div className="lesson-body">
        {current.type === "intro" ? (
          <div className="lesson-intro">
            <div className="eyebrow">{unitInfo?.unit.title ?? "A1"} · Урок {lesson.order}</div>
            <h1>{lesson.title}</h1>
            <p className="page-lead">{lesson.description}</p>
            <div className="meta-row">
              <span className="pill"><Clock size={14} /> {lesson.minutes} мин</span>
              <span className="pill"><ListChecks size={14} /> {totalExercises} заданий</span>
              <span className="pill"><Sparkles size={14} /> {lesson.vocab.length} новых слов</span>
            </div>
            <div className="goals-box">
              <div className="goals-title">Чему научимся</div>
              <ul className="goals-list">
                {lesson.goals.map((goal) => (
                  <li key={goal}><CheckCircle2 size={18} /> <span>{goal}</span></li>
                ))}
              </ul>
            </div>
            <button type="button" className="btn primary large" onClick={goNext}>
              Начать урок <ArrowRight size={18} />
            </button>
          </div>
        ) : null}

        {current.type === "theory" ? (
          <div>
            <div className="eyebrow">Правило {current.index + 1} из {current.total}</div>
            <h2 className="step-title">Разбираемся в правиле</h2>
            <TheoryBlocks blocks={[current.block]} />
            <div className="step-actions">
              <button type="button" className="btn primary large" onClick={goNext}>
                Понятно, дальше <ArrowRight size={18} />
              </button>
            </div>
          </div>
        ) : null}

        {current.type === "examples" ? (
          <div>
            <div className="eyebrow">Примеры</div>
            <h2 className="step-title">Послушай и повтори</h2>
            <p className="muted">Нажимай на значок звука, чтобы услышать фразу. Перевод — под английским предложением.</p>
            <div className="examples-list">
              {lesson.examples.map((example, index) => (
                <div key={example.en} className="example-row">
                  <div className="example-number">{index + 1}</div>
                  <div className="example-main">
                    <div className="example-en">{example.en}</div>
                    <div className="example-ru">{example.ru}</div>
                  </div>
                  {example.audio ? <AudioButton audio={example.audio} /> : null}
                </div>
              ))}
            </div>
            <div className="step-actions">
              <button type="button" className="btn primary large" onClick={goNext}>
                К упражнениям <ArrowRight size={18} />
              </button>
            </div>
          </div>
        ) : null}

        {current.type === "dialogue" && lesson.dialogue ? (
          <div>
            <div className="eyebrow">Диалог</div>
            <h2 className="step-title">{lesson.dialogue.title}</h2>
            <p className="muted">
              Послушай, как Анна и Том используют новую грамматику и слова. Перевод можно скрыть и проверить себя.
            </p>
            <DialoguePlayer lines={lesson.dialogue.lines} title={lesson.dialogue.title} />
            <div className="step-actions">
              <button type="button" className="btn primary large" onClick={goNext}>
                К упражнениям <ArrowRight size={18} />
              </button>
            </div>
          </div>
        ) : null}

        {current.type === "reading" ? (
          <div>
            <div className="eyebrow">Чтение</div>
            <h2 className="step-title">{lesson.reading.title}</h2>
            {lesson.reading.audio ? (
              <div className="reading-audio">
                <AudioButton audio={lesson.reading.audio} label="Прослушать текст" large />
              </div>
            ) : null}
            <div className="reading-card">
              {lesson.reading.paragraphs.map((paragraph, index) => (
                <p key={index}>{paragraph}</p>
              ))}
            </div>
            {lesson.reading.glossary.length > 0 ? (
              <div className="glossary">
                <div className="glossary-title">Словарь к тексту</div>
                <div className="glossary-list">
                  {lesson.reading.glossary.map((item) => (
                    <span key={item.en} className="glossary-item">
                      <strong>{item.en}</strong> — {item.ru}
                    </span>
                  ))}
                </div>
              </div>
            ) : null}
            <div className="step-actions">
              <button type="button" className="btn primary large" onClick={goNext}>
                Ответить на вопросы <ArrowRight size={18} />
              </button>
            </div>
          </div>
        ) : null}

        {current.type === "exercise" ? (
          <div>
            <div className="eyebrow">{current.isReading ? "Вопрос по тексту" : "Упражнение"}</div>
            <ExerciseCard
              key={`${stepIndex}-${current.exercise.id}`}
              exercise={current.exercise}
              onResult={(result) => handleExerciseResult(stepIndex, current.exercise, result)}
              onNext={goNext}
              nextLabel={stepIndex === steps.length - 2 ? "Завершить урок" : "Далее"}
            />
          </div>
        ) : null}

        {current.type === "result" ? (
          <div className="result-screen">
            <div className="result-icon"><CheckCircle2 size={48} /></div>
            <div className="eyebrow">{reward > 0 ? "Урок пройден" : "Урок повторён"}</div>
            <h1>{correctCount} из {totalExercises} верно</h1>
            <p className="page-lead">
              Точность {accuracy}%. {reward > 0 ? `Новые слова добавлены в повторение.` : "Результат сохранён, но XP за повторное прохождение не начисляется."}
            </p>
            <div className="result-stats">
              <div className="result-stat">
                <div className="result-stat-value">+{reward}</div>
                <div className="result-stat-label">XP за урок</div>
              </div>
              <div className="result-stat">
                <div className="result-stat-value">{lesson.vocab.length}</div>
                <div className="result-stat-label">слов в повторении</div>
              </div>
              <div className="result-stat">
                <div className="result-stat-value">{wrongCount}</div>
                <div className="result-stat-label">ошибок в тетради</div>
              </div>
            </div>
            <div className="result-actions">
              {nextLesson ? (
                <Link to={`/lesson/${nextLesson.id}`} className="btn primary large">
                  Следующий урок <ArrowRight size={18} />
                </Link>
              ) : (
                <Link to="/exams" className="btn primary large">
                  Перейти к экзамену <ArrowRight size={18} />
                </Link>
              )}
              {wrongCount > 0 ? (
                <Link to="/review" className="btn secondary large">Повторить ошибки</Link>
              ) : null}
              <Link to="/course" className="btn ghost large">К курсу</Link>
            </div>
          </div>
        ) : null}
      </div>

      {confirmRestart ? (
        <div className="modal-backdrop" role="presentation">
          <div className="modal-card" role="dialog" aria-modal="true" aria-label="Начать урок заново">
            <div className="eyebrow">Сброс урока</div>
            <h2>Начать урок заново?</h2>
            <p className="card-text">
              Текущий прогресс по шагам урока будет сброшен. Пройденные уроки, XP и слова в повторении останутся.
            </p>
            <div className="result-actions">
              <button type="button" className="btn primary" onClick={restartLesson}>
                Начать заново
              </button>
              <button type="button" className="btn ghost" onClick={() => setConfirmRestart(false)}>
                Отмена
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
