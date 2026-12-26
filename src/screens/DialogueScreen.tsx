import { Link, useParams } from "react-router-dom";
import { ArrowLeft, ArrowRight, Clock, MessageCircle } from "lucide-react";
import { DialoguePlayer } from "~/components/DialoguePlayer";
import { dialogues, getDialogue } from "~/content";

export function DialogueScreen() {
  const { dialogueId } = useParams();
  return <DialogueView key={dialogueId ?? "missing"} dialogueId={dialogueId ?? ""} />;
}

function DialogueView({ dialogueId }: { dialogueId: string }) {
  const dialogue = getDialogue(dialogueId);

  if (!dialogue) {
    return (
      <div className="page">
        <div className="card empty-state">
          <h1>Диалог не найден</h1>
          <Link to="/dialogues" className="btn primary">К диалогам</Link>
        </div>
      </div>
    );
  }

  const index = dialogues.findIndex((item) => item.id === dialogue.id);
  const next = index >= 0 ? dialogues[index + 1] : undefined;

  return (
    <div className="page dialogue-page">
      <Link to="/dialogues" className="btn ghost small dialogue-back">
        <ArrowLeft size={16} /> Все диалоги
      </Link>

      <header className="page-header compact">
        <div className="eyebrow">{dialogue.level} · Диалог</div>
        <h1>{dialogue.title}</h1>
        <p className="page-lead">{dialogue.subtitle}. {dialogue.description}</p>
        <div className="meta-row">
          <span className="pill"><Clock size={14} /> {dialogue.minutes} мин</span>
          <span className="pill"><MessageCircle size={14} /> {dialogue.lines.length} реплик</span>
          <span className="pill">Anna — Lessac · Tom — Ryan</span>
        </div>
      </header>

      <section className="card dialogue-full">
        <DialoguePlayer lines={dialogue.lines} title={dialogue.title} />
        <div className="step-actions">
          {next ? (
            <Link to={`/dialogues/${next.id}`} className="btn primary large">
              Следующий диалог <ArrowRight size={18} />
            </Link>
          ) : (
            <Link to="/dialogues" className="btn secondary large">Все диалоги</Link>
          )}
        </div>
      </section>
    </div>
  );
}
