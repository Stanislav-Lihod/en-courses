import { useRef, useState } from "react";
import { Link } from "react-router-dom";
import { CheckCircle2, RotateCcw } from "lucide-react";
import { ExerciseCard } from "~/components/ExerciseCard";
import { mulberry32, shuffle } from "~/lib/date";
import { useAppStore } from "~/store/useAppStore";
import type { ChoiceExercise, ErrorEntry, Exercise, SrsCard } from "~/types";

type ReviewItem =
  | { key: string; kind: "card"; card: SrsCard; exercise: ChoiceExercise }
  | { key: string; kind: "error"; error: ErrorEntry; exercise: Exercise };

const FALLBACK_RU = ["дом", "книга", "друг", "врач", "семья", "город"];
const FALLBACK_EN = ["house", "book", "friend", "doctor", "family", "city"];

function buildCardItem(card: SrsCard, allCards: SrsCard[], index: number): ReviewItem {
  const direction: "en-ru" | "ru-en" = index % 2 === 0 ? "en-ru" : "ru-en";
  const correct = direction === "en-ru" ? card.ru : card.en;
  const fallback = direction === "en-ru" ? FALLBACK_RU : FALLBACK_EN;

  const pool = Array.from(
    new Set(
      allCards
        .filter((item) => item.id !== card.id)
        .map((item) => (direction === "en-ru" ? item.ru : item.en))
        .concat(fallback)
        .filter((value) => value !== correct)
    )
  );

  const offset = (index * 3 + card.id.length) % Math.max(1, pool.length);
  const distractors: string[] = [];
  for (let step = 0; step < pool.length && distractors.length < 3; step += 1) {
    const candidate = pool[(offset + step) % pool.length];
    if (!distractors.includes(candidate)) distractors.push(candidate);
  }

  const options = shuffle([correct, ...distractors], mulberry32(index * 7919 + 17));
  const exercise: ChoiceExercise = {
    kind: "choice",
    id: `review-card-${card.id}`,
    topic: "review",
    instruction: direction === "en-ru" ? "Выбери перевод слова" : "Выбери английское слово",
    prompt: direction === "en-ru" ? card.en : card.ru,
    options,
    answer: options.indexOf(correct),
    explanation: `${card.en} — ${card.ru}`,
    audio: direction === "en-ru" ? card.audio : undefined,
  };

  return { key: `card-${card.id}`, kind: "card", card, exercise };
}

function buildSession(): ReviewItem[] {
  const state = useAppStore.getState();
  const now = Date.now();
  const allCards = Object.values(state.cards);
  const dueCards = allCards
    .filter((card) => card.dueAt <= now)
    .sort((a, b) => a.dueAt - b.dueAt)
    .slice(0, 20);
  const openErrors = state.errors.filter((entry) => !entry.resolvedAt).slice(0, 10);

  return [
    ...dueCards.map((card, index) => buildCardItem(card, allCards, index)),
    ...openErrors.map<ReviewItem>((error) => ({
      key: `error-${error.id}`,
      kind: "error",
      error,
      exercise: error.exercise,
    })),
  ];
}

export function ReviewScreen() {
  const [session] = useState<ReviewItem[]>(() => buildSession());
  const [index, setIndex] = useState(0);
  const [finished, setFinished] = useState(session.length === 0);
  const [correctCards, setCorrectCards] = useState(0);
  const [resolvedErrors, setResolvedErrors] = useState(0);
  const [xpEarned, setXpEarned] = useState(0);
  const answered = useRef<Set<number>>(new Set());

  const gradeCard = useAppStore((state) => state.gradeCard);
  const resolveError = useAppStore((state) => state.resolveError);
  const retryErrorWrong = useAppStore((state) => state.retryErrorWrong);

  const totalCards = session.filter((item) => item.kind === "card").length;
  const totalErrors = session.filter((item) => item.kind === "error").length;

  if (session.length === 0) {
    return (
      <div className="page">
        <header className="page-header">
          <div className="eyebrow">Повторение</div>
          <h1>Пока нечего повторять</h1>
          <p className="page-lead">
            Слова из пройденных уроков и ошибки из упражнений появятся здесь. Начни с нового урока или экзамена.
          </p>
        </header>
        <div className="card empty-state">
          <RotateCcw size={40} />
          <p>Повторение — самый важный шаг, чтобы слова не забывались.</p>
          <div className="result-actions">
            <Link to="/" className="btn primary">На главную</Link>
            <Link to="/course" className="btn secondary">К курсу</Link>
          </div>
        </div>
      </div>
    );
  }

  if (finished) {
    return (
      <div className="page">
        <div className="result-screen card">
          <div className="result-icon"><CheckCircle2 size={48} /></div>
          <div className="eyebrow">Повторение завершено</div>
          <h1>Отличная практика!</h1>
          <p className="page-lead">Слова и ошибки снова вернутся, когда придёт время.</p>
          <div className="result-stats">
            <div className="result-stat">
              <div className="result-stat-value">{correctCards}</div>
              <div className="result-stat-label">слов верно из {totalCards}</div>
            </div>
            <div className="result-stat">
              <div className="result-stat-value">{resolvedErrors}</div>
              <div className="result-stat-label">ошибок закрыто из {totalErrors}</div>
            </div>
            <div className="result-stat">
              <div className="result-stat-value">+{xpEarned}</div>
              <div className="result-stat-label">XP за повторение</div>
            </div>
          </div>
          <div className="result-actions">
            <Link to="/" className="btn primary large">На главную</Link>
            <Link to="/course" className="btn secondary large">К курсу</Link>
          </div>
        </div>
      </div>
    );
  }

  const item = session[index];

  function handleResult(result: { correct: boolean; almost: boolean; yourAnswer: string }) {
    if (answered.current.has(index)) return;
    answered.current.add(index);

    if (item.kind === "card") {
      gradeCard(item.card.id, result.correct ? "good" : "again");
      if (result.correct) {
        setCorrectCards((value) => value + 1);
        setXpEarned((value) => value + 1);
      }
      return;
    }

    if (result.correct) {
      resolveError(item.error.id);
      setResolvedErrors((value) => value + 1);
      setXpEarned((value) => value + 2);
    } else {
      retryErrorWrong(item.error.id, result.yourAnswer);
    }
  }

  function goNext() {
    if (index >= session.length - 1) {
      setFinished(true);
      return;
    }
    setIndex((value) => value + 1);
  }

  return (
    <div className="page review-page">
      <header className="page-header compact">
        <div className="eyebrow">Повторение</div>
        <h1>Слова и ошибки</h1>
        <div className="progress-bar big">
          <div
            className="progress-fill"
            style={{ width: `${Math.round((index / session.length) * 100)}%` }}
          />
        </div>
        <div className="muted small-text">
          Карточка {index + 1} из {session.length}: слов — {totalCards}, ошибок — {totalErrors}
        </div>
      </header>

      <div className="card review-card">
        <div className="review-context">
          {item.kind === "card" ? "Карточка слова" : `Ошибка из урока «${item.error.lessonTitle}»`}
        </div>
        <ExerciseCard
          key={item.key}
          exercise={item.exercise}
          onResult={handleResult}
          onNext={goNext}
          nextLabel={index === session.length - 1 ? "Завершить повторение" : "Далее"}
        />
      </div>
    </div>
  );
}
