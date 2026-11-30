import { useEffect, useRef, useState } from "react";
import type { Route } from "../../shared/schema";
import { HoldToTalk } from "../components/HoldToTalk";
import { MapView } from "../components/MapView";
import { ApiError, api, failureText } from "../lib/api";
import { LINES } from "../lib/langs";
import type { Clip } from "../lib/mic";
import { speak, speakAll, stopSpeaking } from "../lib/speech";
import { BackBar } from "./Record";

type Props = {
  route: Route;
  unclear: string[];
  onChange: (route: Route) => void;
  onConfirm: () => void;
  onBack: () => void;
};

export function Review({ route, unclear, onChange, onConfirm, onBack }: Props) {
  const lang = route.language;
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [changed, setChanged] = useState<number[]>([]);
  const [reading, setReading] = useState(false);
  const readId = useRef(0);

  async function readBack() {
    const id = ++readId.current;
    setReading(true);
    await speakAll(
      [...route.steps.map((s) => `${s.order}. ${s.instruction}`), LINES[lang].confirm],
      lang,
      () => readId.current !== id,
    );
    if (readId.current === id) setReading(false);
  }

  function stopReading() {
    readId.current++;
    stopSpeaking();
    setReading(false);
  }

  // Read the route back as soon as it's ready: the recorder confirms by ear, not by reading.
  // biome-ignore lint/correctness/useExhaustiveDependencies: once, on arrival
  useEffect(() => {
    void readBack();
    return () => {
      readId.current++;
      stopSpeaking();
    };
  }, []);

  async function correct(clip: Clip) {
    stopReading();
    setBusy(true);
    setMessage("");
    try {
      const res = await api.revise({ route, audio: clip.audio, mimeType: clip.mimeType });
      if (!res.understood) {
        setMessage(res.confirmation || LINES[lang].sayAgain);
        void speak(res.confirmation || LINES[lang].sayAgain, lang);
        return;
      }
      const diff = res.route.steps
        .filter((s, i) => {
          const before = route.steps[i];
          return !before || before.landmark !== s.landmark || before.instruction !== s.instruction || before.turn !== s.turn;
        })
        .map((s) => s.order);
      setChanged(diff);
      onChange(res.route);
      setMessage(res.confirmation);
      void speak(res.confirmation, lang);
    } catch (err) {
      setMessage(failureText[err instanceof ApiError ? err.kind : "failed"]);
    } finally {
      setBusy(false);
    }
  }

  const lm = route.last_metres;
  const details = [lm.gate, lm.floor, lm.bell, lm.notes].filter(Boolean);

  return (
    <main className="screen">
      <BackBar onBack={onBack} />
      <MapView trail={route.trail} steps={route.steps} label="Map of your route with numbered landmarks" />

      <section className="stack">
        <h1 className="title">Is this the way?</h1>
        {unclear.length > 0 && (
          <p className="note">Pata couldn't make out: {unclear.join("; ")}. Hold the button below and say that part again.</p>
        )}
        <ol className="steps">
          {route.steps.map((s) => (
            <li key={s.order} className={changed.includes(s.order) ? "step is-changed" : "step"}>
              <span className="step-n">{s.order}</span>
              <div>
                <p className="step-landmark" lang={lang}>
                  {s.landmark}
                </p>
                <p lang={lang}>{s.instruction}</p>
                <p className="muted">
                  {s.instruction_en}
                  {s.distance_m ? ` · ${s.distance_m} m` : ""}
                </p>
              </div>
            </li>
          ))}
        </ol>
        {details.length > 0 && (
          <div className="last">
            <p className="kicker">The last few metres</p>
            <p lang={lang}>{details.join(" · ")}</p>
          </div>
        )}

        <div className="row">
          {reading ? (
            <button type="button" className="btn" onClick={stopReading}>
              Stop reading
            </button>
          ) : (
            <button type="button" className="btn" onClick={() => void readBack()}>
              Read it back again
            </button>
          )}
        </div>

        {message && (
          <p className="said" lang={lang} aria-live="polite">
            {message}
          </p>
        )}

        <HoldToTalk
          label="Hold and say what to change"
          busyLabel="Changing it…"
          busy={busy}
          onClip={(c) => void correct(c)}
          onMicError={() =>
            setMessage("Pata needs the microphone to hear your correction. Allow it in your browser's site settings.")
          }
        />
        <button type="button" className="btn btn-primary btn-big" onClick={onConfirm} disabled={busy}>
          Looks right, make my link
        </button>
      </section>
    </main>
  );
}
