import { useEffect, useState } from "react";
import { Check, RotateCcw, X } from "lucide-react";
import { AudioButton } from "~/components/AudioButton";
import { checkChoiceAnswer, checkTextAnswer, normalizeAnswer } from "~/lib/answerCheck";
import type { Exercise } from "~/types";

export interface ExerciseResult {
  correct: boolean;
  almost: boolean;
  yourAnswer: string;
  displayYour: string;
  lookalikes?: string[];
}

interface ExerciseCardProps {
  exercise: Exercise;
  onResult: (result: ExerciseResult) => void;
  onNext?: () => void;
  nextLabel?: string;
}

function lookalikeNote(lookalikes: string[], correct: boolean): string {
  const plural = lookalikes.length > 1;
  const letters = lookalikes.map((char) => `«${char}»`).join(", ");
  const verb = plural ? "были русские буквы" : "была русская буква";
  const pronoun = plural ? "они выглядят" : "она выглядит";
  const adjective = plural ? "латинские" : "латинская";
  const start = correct ? "Засчитано, но в ответе" : "В ответе";
  return `${start} ${verb} ${letters} — ${pronoun} как ${adjective}. Проверь раскладку клавиатуры.`;
}

function PromptText({ prompt }: { prompt: string }) {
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

export function ExerciseCard({ exercise, onResult, onNext, nextLabel }: ExerciseCardProps) {
  const [selected, setSelected] = useState<number | null>(null);
  const [text, setText] = useState("");
  const [picked, setPicked] = useState<number[]>([]);
  const [submitted, setSubmitted] = useState(false);
  const [result, setResult] = useState<ExerciseResult | null>(null);

  useEffect(() => {
    setSelected(null);
    setText("");
    setPicked([]);
    setSubmitted(false);
    setResult(null);
  }, [exercise]);

  function evaluate(): ExerciseResult | null {
    if (exercise.kind === "choice") {
      if (selected === null) return null;
      return {
        correct: checkChoiceAnswer(selected, exercise.answer),
        almost: false,
        yourAnswer: String(selected),
        displayYour: exercise.options[selected],
      };
    }

    if (exercise.kind === "gap") {
      if (!text.trim()) return null;
      const checked = checkTextAnswer(text, exercise.answers);
      return {
        correct: checked.correct,
        almost: checked.almost,
        yourAnswer: text,
        displayYour: text,
        lookalikes: checked.lookalikes,
      };
    }

    if (exercise.kind === "order") {
      if (picked.length !== exercise.tokens.length) return null;
      const sentence = picked.map((index) => exercise.tokens[index]).join(" ");
      const checked = checkTextAnswer(sentence, exercise.answers);
      return {
        correct: checked.correct,
        almost: checked.almost,
        yourAnswer: sentence,
        displayYour: sentence,
        lookalikes: checked.lookalikes,
      };
    }

    if (!text.trim()) return null;
    const checked = checkTextAnswer(text, exercise.answers);
    return {
      correct: checked.correct,
      almost: checked.almost,
      yourAnswer: text,
      displayYour: text,
      lookalikes: checked.lookalikes,
    };
  }

  function submit() {
    if (submitted) return;
    const evaluation = evaluate();
    if (!evaluation) return;
    setResult(evaluation);
    setSubmitted(true);
    onResult(evaluation);
  }

  const canSubmit =
    exercise.kind === "choice"
      ? selected !== null
      : exercise.kind === "order"
        ? picked.length === exercise.tokens.length
        : text.trim().length > 0;

  const correctDisplay =
    exercise.kind === "choice"
      ? exercise.options[exercise.answer]
      : exercise.answers[0];

  return (
    <div className="exercise-card">
      {exercise.instruction ? <div className="exercise-instruction">{exercise.instruction}</div> : null}

      {exercise.kind === "choice" && exercise.audio ? (
        <div className="exercise-audio-row">
          <AudioButton audio={exercise.audio} label="Прослушать" large />
        </div>
      ) : null}

      {exercise.kind === "choice" ? <PromptText prompt={exercise.prompt} /> : null}

      {exercise.kind === "gap" ? <PromptText prompt={exercise.prompt} /> : null}

      {exercise.kind === "order" ? (
        <div className="order-area">
          <div className="order-selected" aria-label="Твой ответ">
            {picked.length === 0 ? (
              <span className="order-placeholder">Нажимай на слова ниже, чтобы собрать предложение</span>
            ) : (
              picked.map((tokenIndex, position) => (
                <button
                  key={`${tokenIndex}-${position}`}
                  type="button"
                  className="word-chip selected"
                  disabled={submitted}
                  onClick={() => setPicked((current) => current.filter((_, index) => index !== position))}
                >
                  {exercise.tokens[tokenIndex]}
                </button>
              ))
            )}
          </div>
          <div className="order-bank">
            {exercise.tokens.map((token, tokenIndex) => {
              const used = picked.includes(tokenIndex);
              if (used) {
                return <span key={tokenIndex} className="word-chip ghost" aria-hidden="true">{token}</span>;
              }
              return (
                <button
                  key={tokenIndex}
                  type="button"
                  className="word-chip"
                  disabled={submitted}
                  onClick={() => setPicked((current) => [...current, tokenIndex])}
                >
                  {token}
                </button>
              );
            })}
          </div>
          {!submitted && picked.length > 0 ? (
            <button
              type="button"
              className="text-btn"
              onClick={() => setPicked([])}
            >
              <RotateCcw size={15} /> Сбросить
            </button>
          ) : null}
        </div>
      ) : null}

      {exercise.kind === "translate" ? (
        <div className="translate-area">
          <div className="translate-label">Переведи на английский:</div>
          <div className="translate-prompt">{exercise.promptRu}</div>
          <input
            className="text-input"
            value={text}
            onChange={(event) => setText(event.target.value)}
            disabled={submitted}
            placeholder="Напиши по-английски…"
            autoComplete="off"
            autoCapitalize="off"
            spellCheck={false}
            onKeyDown={(event) => {
              if (event.key === "Enter") submit();
            }}
          />
        </div>
      ) : null}

      {exercise.kind === "gap" ? (
        <input
          className="text-input"
          value={text}
          onChange={(event) => setText(event.target.value)}
          disabled={submitted}
          placeholder="Впиши слово…"
          autoComplete="off"
          autoCapitalize="off"
          spellCheck={false}
          onKeyDown={(event) => {
            if (event.key === "Enter") submit();
          }}
        />
      ) : null}

      {exercise.kind === "choice" ? (
        <div className="options">
          {exercise.options.map((option, index) => {
            let className = "option-btn";
            if (selected === index) className += " selected";
            if (submitted && index === exercise.answer) className += " correct";
            if (submitted && selected === index && index !== exercise.answer) className += " wrong";
            return (
              <button
                key={index}
                type="button"
                className={className}
                disabled={submitted}
                onClick={() => setSelected(index)}
              >
                <span className="option-letter">{String.fromCharCode(65 + index)}</span>
                <span>{option}</span>
                {submitted && index === exercise.answer ? <Check size={18} /> : null}
                {submitted && selected === index && index !== exercise.answer ? <X size={18} /> : null}
              </button>
            );
          })}
        </div>
      ) : null}

      {!submitted ? (
        <div className="exercise-actions">
          <button
            type="button"
            className="btn primary"
            disabled={!canSubmit}
            onClick={submit}
          >
            Проверить
          </button>
        </div>
      ) : null}

      {submitted && result ? (
        <div className={`feedback ${result.correct ? "ok" : "bad"}`}>
          <div className="feedback-title">
            {result.correct
              ? result.almost
                ? "Почти! Небольшая опечатка — засчитано."
                : "Верно!"
              : "Не совсем."}
          </div>
          {!result.correct ? (
            <div className="feedback-answer">
              Правильный ответ: <strong>{correctDisplay}</strong>
            </div>
          ) : null}
          {!result.correct && normalizeAnswer(result.yourAnswer) ? (
            <div className="feedback-your">Твой ответ: {result.displayYour}</div>
          ) : null}
          {result.lookalikes && result.lookalikes.length > 0 ? (
            <div className="feedback-note">
              {lookalikeNote(result.lookalikes, result.correct)}
            </div>
          ) : null}
          {exercise.explanation ? <div className="feedback-explain">{exercise.explanation}</div> : null}
          {onNext ? (
            <div className="exercise-actions">
              <button type="button" className="btn primary" onClick={onNext}>
                {nextLabel ?? "Далее"}
              </button>
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
