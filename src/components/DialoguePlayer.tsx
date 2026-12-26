import { useEffect, useRef, useState } from "react";
import { Eye, EyeOff, Play, Square, Volume2 } from "lucide-react";
import { audioUrl } from "~/lib/audio";
import type { DialogueLine, DialogueSpeaker } from "~/types";

const SPEAKERS: Record<DialogueSpeaker, { name: string; initial: string }> = {
  anna: { name: "Anna", initial: "A" },
  tom: { name: "Tom", initial: "T" },
};

interface DialoguePlayerProps {
  lines: DialogueLine[];
  title?: string;
}

export function DialoguePlayer({ lines, title }: DialoguePlayerProps) {
  const [showRu, setShowRu] = useState(true);
  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const [playingAll, setPlayingAll] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const tokenRef = useRef(0);

  function releaseAudio() {
    tokenRef.current += 1;
    const element = audioRef.current;
    audioRef.current = null;
    if (element) {
      element.onended = null;
      element.onerror = null;
      element.pause();
    }
  }

  function stopAudio() {
    releaseAudio();
    setActiveIndex(null);
    setPlayingAll(false);
  }

  useEffect(() => {
    return () => {
      releaseAudio();
    };
  }, []);

  function playLine(index: number) {
    if (activeIndex === index && audioRef.current) {
      stopAudio();
      return;
    }
    stopAudio();
    const token = tokenRef.current;
    const element = new Audio(audioUrl(lines[index].audio));
    audioRef.current = element;
    setActiveIndex(index);
    const finish = () => {
      if (tokenRef.current !== token) return;
      audioRef.current = null;
      setActiveIndex(null);
    };
    element.onended = finish;
    element.onerror = finish;
    void element.play().catch(finish);
  }

  function playAllFrom(index: number, token: number) {
    if (tokenRef.current !== token) return;
    if (index >= lines.length) {
      audioRef.current = null;
      setActiveIndex(null);
      setPlayingAll(false);
      return;
    }
    const element = new Audio(audioUrl(lines[index].audio));
    audioRef.current = element;
    setActiveIndex(index);
    const finish = () => {
      if (tokenRef.current !== token) return;
      playAllFrom(index + 1, token);
    };
    element.onended = finish;
    element.onerror = () => {
      if (tokenRef.current !== token) return;
      audioRef.current = null;
      setActiveIndex(null);
      setPlayingAll(false);
    };
    void element.play().catch(() => {
      if (tokenRef.current !== token) return;
      audioRef.current = null;
      setActiveIndex(null);
      setPlayingAll(false);
    });
  }

  function toggleAll() {
    if (playingAll) {
      stopAudio();
      return;
    }
    stopAudio();
    const token = tokenRef.current;
    setPlayingAll(true);
    playAllFrom(0, token);
  }

  return (
    <div className="dialogue-player">
      <div className="dialogue-toolbar">
        <button type="button" className="btn primary small" onClick={toggleAll}>
          {playingAll ? (
            <><Square size={14} /> Остановить</>
          ) : (
            <><Play size={15} /> Слушать весь диалог</>
          )}
        </button>
        <button
          type="button"
          className="btn secondary small"
          onClick={() => setShowRu((value) => !value)}
          aria-pressed={showRu}
        >
          {showRu ? (
            <><EyeOff size={15} /> Скрыть перевод</>
          ) : (
            <><Eye size={15} /> Показать перевод</>
          )}
        </button>
      </div>

      <div className="dialogue-chat" aria-label={title ? `Диалог: ${title}` : "Диалог"}>
        {lines.map((line, index) => {
          const speaker = SPEAKERS[line.speaker];
          const active = activeIndex === index;
          return (
            <div
              key={line.audio}
              className={`dialogue-line ${line.speaker}${active ? " playing" : ""}`}
            >
              <div className="dialogue-avatar" aria-hidden="true">{speaker.initial}</div>
              <div className="dialogue-bubble">
                <div className="dialogue-meta">
                  <span className="dialogue-name">{speaker.name}</span>
                  <button
                    type="button"
                    className={`audio-btn dialogue-audio${active ? " playing" : ""}`}
                    onClick={() => playLine(index)}
                    aria-label={active ? `Остановить реплику: ${speaker.name}` : `Прослушать реплику: ${speaker.name}`}
                  >
                    <Volume2 size={18} strokeWidth={2.2} />
                  </button>
                </div>
                <div className="dialogue-en">{line.en}</div>
                {showRu ? <div className="dialogue-ru">{line.ru}</div> : null}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
