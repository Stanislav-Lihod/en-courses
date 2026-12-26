import { useEffect, useRef, useState } from "react";
import { Volume2 } from "lucide-react";
import { audioUrl } from "~/lib/audio";

interface AudioButtonProps {
  audio: string;
  label?: string;
  large?: boolean;
}

export function AudioButton({ audio, label, large }: AudioButtonProps) {
  const elementRef = useRef<HTMLAudioElement | null>(null);
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    return () => {
      elementRef.current?.pause();
      elementRef.current = null;
    };
  }, [audio]);

  const toggle = () => {
    if (!elementRef.current) {
      const element = new Audio(audioUrl(audio));
      element.addEventListener("ended", () => setPlaying(false));
      element.addEventListener("pause", () => setPlaying(false));
      elementRef.current = element;
    }

    const element = elementRef.current;
    if (playing) {
      element.pause();
      setPlaying(false);
      return;
    }

    element.currentTime = 0;
    element
      .play()
      .then(() => setPlaying(true))
      .catch(() => setPlaying(false));
  };

  return (
    <button
      type="button"
      className={`audio-btn${label ? " with-label" : ""}${large ? " large" : ""}${playing ? " playing" : ""}`}
      onClick={toggle}
      aria-label={label ?? "Прослушать"}
    >
      <Volume2 size={large ? 22 : 18} strokeWidth={2.2} />
      {label ? <span>{playing ? "Играет…" : label}</span> : null}
    </button>
  );
}
