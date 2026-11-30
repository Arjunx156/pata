import { useSlowVoice, useSpeaking } from "../lib/hooks";

// Four bars that move while Pata is talking, so a glance tells you it is speaking.
export function SpeakingBars() {
  const speaking = useSpeaking();
  return (
    <span className={`bars ${speaking ? "is-on" : ""}`} aria-hidden="true">
      <i />
      <i />
      <i />
      <i />
    </span>
  );
}

export function VoiceSpeed() {
  const [slow, setSlow] = useSlowVoice();
  return (
    <div className="seg" role="group" aria-label="Voice speed">
      <span className="seg-k">Voice</span>
      <button type="button" aria-pressed={!slow} onClick={() => setSlow(false)}>
        Normal
      </button>
      <button type="button" aria-pressed={slow} onClick={() => setSlow(true)}>
        Slower
      </button>
    </div>
  );
}

// The last few seconds of loudness, drawn as a moving waveform while recording.
export function Wave({ levels, bars = 40 }: { levels: number[]; bars?: number }) {
  const pad = Math.max(0, bars - levels.length);
  return (
    <div className="wave" aria-hidden="true">
      {Array.from({ length: bars }, (_, i) => {
        const v = i < pad ? 0 : levels[i - pad];
        return <span key={i} style={{ transform: `scaleY(${Math.max(0.06, Math.min(1, v * 1.4))})` }} />;
      })}
    </div>
  );
}

// A route line that keeps drawing itself: shown while Gemini reads a recording.
export function Working() {
  return (
    <svg className="working" viewBox="0 0 160 40" aria-hidden="true">
      <path d="M6 30 C 34 30, 30 10, 62 10 S 96 32, 120 24 S 146 8, 154 10" pathLength={1} />
      <circle cx="154" cy="10" r="5" />
    </svg>
  );
}
