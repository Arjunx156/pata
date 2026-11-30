import { useRef, useState } from "react";
import { type Clip, type Mic, MicError, openMic } from "../lib/mic";
import { stopSpeaking } from "../lib/speech";

type Props = {
  label: string;
  busyLabel: string;
  busy: boolean;
  onClip: (clip: Clip) => void;
  onMicError: (kind: MicError["kind"]) => void;
  variant?: "bar" | "tall" | "pill";
};

// Push-to-talk: works in traffic noise because Pata only listens while the button is held.
export function HoldToTalk({ label, busyLabel, busy, onClip, onMicError, variant = "bar" }: Props) {
  const [listening, setListening] = useState(false);
  const [level, setLevel] = useState(0);
  const [hint, setHint] = useState("");
  const mic = useRef<Mic | null>(null);
  const held = useRef(false);

  async function start() {
    if (busy || held.current) return;
    held.current = true;
    setHint("");
    stopSpeaking();
    try {
      const m = await openMic(setLevel);
      if (!held.current) return m.cancel();
      mic.current = m;
      setListening(true);
    } catch (err) {
      held.current = false;
      onMicError(err instanceof MicError ? err.kind : "unsupported");
    }
  }

  async function end() {
    if (!held.current) return;
    held.current = false;
    const m = mic.current;
    mic.current = null;
    setListening(false);
    setLevel(0);
    if (!m) return;
    if (m.elapsed() < 0.6) {
      m.cancel();
      setHint("Keep holding while you speak.");
      return;
    }
    onClip(await m.stop());
  }

  const text = busy ? busyLabel : listening ? "Listening… let go when done" : label;
  const state = busy ? "is-busy" : listening ? "is-listening" : "";
  return (
    <div className={`talk talk-${variant}`}>
      <button
        type="button"
        className={`talk-btn ${state}`}
        style={{ "--level": level } as React.CSSProperties}
        disabled={busy}
        aria-busy={busy}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          void start();
        }}
        onPointerUp={() => void end()}
        onPointerCancel={() => void end()}
        onKeyDown={(e) => {
          if ((e.key === " " || e.key === "Enter") && !e.repeat) {
            e.preventDefault();
            void start();
          }
        }}
        onKeyUp={(e) => {
          if (e.key === " " || e.key === "Enter") void end();
        }}
        onContextMenu={(e) => e.preventDefault()}
      >
        <span className="talk-mic" aria-hidden="true">
          <span className="talk-ripple" />
          <span className="talk-ripple" />
          <MicGlyph />
        </span>
        <span className="talk-text" key={text}>
          {text}
        </span>
      </button>
      <p className="talk-hint" aria-live="polite">
        {hint}
      </p>
    </div>
  );
}

function MicGlyph() {
  return (
    <svg className="talk-glyph" viewBox="0 0 24 24" width="26" height="26" aria-hidden="true">
      <rect x="9" y="3" width="6" height="11" rx="3" fill="currentColor" />
      <path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21" stroke="currentColor" strokeWidth="2" fill="none" strokeLinecap="round" />
    </svg>
  );
}
