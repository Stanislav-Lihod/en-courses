import { Link, useNavigate } from "react-router-dom";
import { CheckCircle2, ClipboardCheck, Clock, GraduationCap, Play, RotateCcw } from "lucide-react";
import { exams } from "~/content";
import { formatDuration, formatDateTime } from "~/lib/date";
import { useAppStore } from "~/store/useAppStore";

export function ExamsScreen() {
  const navigate = useNavigate();
  const examAttempts = useAppStore((state) => state.examAttempts);
  const activeExam = useAppStore((state) => state.activeExam);
  const startExam = useAppStore((state) => state.startExam);

  return (
    <div className="page">
      <header className="page-header">
        <div className="eyebrow">Проверка уровня</div>
        <h1>Экзамены</h1>
        <p className="page-lead">
          Экзамен можно сдать в любой момент, даже до уроков. Он покажет, что ты уже знаешь, а какие темы стоит подтянуть.
        </p>
      </header>

      <div className="exams-list">
        {exams.map((exam) => {
          const attempts = examAttempts.filter((attempt) => attempt.examId === exam.id);
          const passed = attempts.some((attempt) => attempt.passed);
          const best = attempts.reduce((max, attempt) => Math.max(max, attempt.percent), 0);
          const active = activeExam?.examId === exam.id;
          const questionCount =
            exam.sections.grammar.pick +
            exam.sections.reading.pick * (exam.sections.reading.passages[0]?.questions.length ?? 0) +
            exam.sections.listening.pick;

          function handleStart() {
            if (active) {
              navigate(`/exam/${exam.id}`);
              return;
            }
            startExam(exam.id, Date.now(), exam.timeLimitSec);
            navigate(`/exam/${exam.id}`);
          }

          function handleRestart() {
            startExam(exam.id, Date.now(), exam.timeLimitSec);
            navigate(`/exam/${exam.id}`);
          }

          return (
            <section key={exam.id} className="card exam-card">
              <div className="exam-card-head">
                <div className="exam-icon"><GraduationCap size={28} /></div>
                <div>
                  <div className="card-kicker">Уровень {exam.level}</div>
                  <h2>{exam.title}</h2>
                  <p className="card-text">{exam.description}</p>
                </div>
                {passed ? <span className="badge green-badge"><CheckCircle2 size={14} /> Сдан</span> : null}
              </div>

              <div className="meta-row">
                <span className="pill"><Clock size={14} /> {Math.round(exam.timeLimitSec / 60)} минут</span>
                <span className="pill"><ClipboardCheck size={14} /> {questionCount} вопросов</span>
                <span className="pill">Зачёт: {exam.passPercent}%</span>
              </div>

              <ul className="exam-rules">
                {exam.rules.map((rule) => (
                  <li key={rule}>{rule}</li>
                ))}
              </ul>

              {attempts.length > 0 ? (
                <div className="exam-best">
                  {passed ? "Лучший результат" : "Лучшая попытка"}: <strong>{best}%</strong> · попыток: {attempts.length}
                </div>
              ) : null}

              {active ? (
                <div className="exam-active-note">
                  Экзамен уже идёт. Таймер продолжает отсчёт — осталось примерно{" "}
                  {formatDuration(Math.max(0, Math.ceil((activeExam!.deadlineAt - Date.now()) / 1000)))}.
                </div>
              ) : null}

              <div className="exam-actions">
                <button type="button" className="btn primary large" onClick={handleStart}>
                  {active ? <><Play size={18} /> Продолжить экзамен</> : <><Play size={18} /> {attempts.length > 0 ? "Сдать ещё раз" : "Начать экзамен"}</>}
                </button>
                {active ? (
                  <button type="button" className="btn secondary" onClick={handleRestart}>
                    <RotateCcw size={17} /> Начать заново
                  </button>
                ) : null}
              </div>

              {attempts.length > 0 ? (
                <div className="attempts-list">
                  <div className="attempts-title">История попыток</div>
                  {attempts.map((attempt) => (
                    <Link key={attempt.id} to={`/exam-result/${attempt.id}`} className="attempt-row">
                      <span>{formatDateTime(attempt.finishedAt)}</span>
                      <span className={`badge ${attempt.passed ? "green-badge" : "muted-badge"}`}>
                        {attempt.percent}% · {attempt.passed ? "сдан" : "не сдан"}
                      </span>
                    </Link>
                  ))}
                </div>
              ) : null}
            </section>
          );
        })}

        <section className="card coming-card">
          <div className="card-kicker">Как это работает</div>
          <h2>Экзамены можно сдавать в любом порядке</h2>
          <p className="card-text">
            Начинать с A1 необязательно: если чувствуешь, что уровень уже знаком, сразу открывай экзамен повыше. После сдачи уровня приложение предложит попробовать следующий, а разбор покажет темы, которые стоит подтянуть.
          </p>
        </section>
      </div>
    </div>
  );
}
