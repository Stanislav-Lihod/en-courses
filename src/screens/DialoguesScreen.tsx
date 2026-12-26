import { Link } from "react-router-dom";
import { ArrowRight, Clock, MessageCircle } from "lucide-react";
import { course, dialogues } from "~/content";

export function DialoguesScreen() {
  return (
    <div className="page">
      <header className="page-header">
        <div className="eyebrow">Разговорная практика</div>
        <h1>Диалоги</h1>
        <p className="page-lead">
          {dialogues.length} коротких диалогов Анны и Тома: Анну озвучивает женский голос Lessac, Тома — мужской Ryan.
          Слушай целиком или по репликам, скрывай перевод и повторяй интонацию.
        </p>
      </header>

      <div className="dialogue-levels">
        {course.levels.map((level) => {
          const items = dialogues.filter((dialogue) => dialogue.level === level.id);
          if (items.length === 0) return null;
          return (
            <section key={level.id} className="dialogue-level">
              <div className="level-head">
                <div>
                  <div className="level-title">{level.title}</div>
                  <div className="muted">{level.subtitle}</div>
                </div>
                <span className="badge green-badge">Диалоги: {items.length}</span>
              </div>

              <div className="dialogue-cards">
                {items.map((dialogue) => (
                  <Link key={dialogue.id} to={`/dialogues/${dialogue.id}`} className="dialogue-card">
                    <div className="dialogue-card-icon"><MessageCircle size={22} /></div>
                    <div className="dialogue-card-main">
                      <div className="dialogue-card-kicker">
                        {dialogue.level} · {dialogue.lines.length} реплик · <Clock size={12} /> {dialogue.minutes} мин
                      </div>
                      <div className="dialogue-card-title">{dialogue.title}</div>
                      <div className="dialogue-card-sub">{dialogue.subtitle}</div>
                      <div className="dialogue-card-desc">{dialogue.description}</div>
                    </div>
                    <ArrowRight size={18} className="lesson-row-arrow" />
                  </Link>
                ))}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
