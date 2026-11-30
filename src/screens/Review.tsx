import { useEffect, useRef, useState } from "react";
import type { Route } from "../../shared/schema";
import { BackBar } from "../components/Brand";
import { HoldToTalk } from "../components/HoldToTalk";
import { MapView } from "../components/MapView";
import { VoiceSpeed } from "../components/Voice";
import { ApiError, api, failureText } from "../lib/api";
import { LINES } from "../lib/langs";
import type { Clip } from "../lib/mic";
import { speak, speakAll, stopSpeaking } from "../lib/speech";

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
  const [reading, setReading] = useState(-1); // index of the line being read aloud
  const readId = useRef(0);

  async function readBack() {
    const id = ++readId.current;
    await speakAll(
      [...route.steps.map((s) => `${s.order}. ${s.instruction}`), LINES[lang].confirm],
      lang,
      () => readId.current !== id,
      setReading,
    );
    if (readId.current === id) setReading(-1);
  }

  function stopReading() {
    readId.current++;
    stopSpeaking();
    setReading(-1);
  }

  // Read the route back as soon as it's ready: the recorder confirms by ear, not by reading.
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
  const total = route.steps.reduce((sum, s) => sum + (s.distance_m ?? 0), 0);

  return (
    <main className="screen screen-map">
      <BackBar onBack={onBack} />
      <MapView trail={route.trail} steps={route.steps} draw label="Map of your route with numbered landmarks" />

      <div className="panel">
        <section className="stack enter">
          <div>
            <h1 className="title">Is this the way?</h1>
            <p className="muted">
              {route.steps.length} steps{total ? `, about ${total} m from the main road` : ""}. Listen, and correct anything by
              voice.
            </p>
          </div>
          {unclear.length > 0 && (
            <p className="note">Pata couldn't make out: {unclear.join("; ")}. Hold the button below and say that part again.</p>
          )}
          <ol className="steps">
            {route.steps.map((s, i) => (
              <li
                key={`${s.order}-${s.landmark}`}
                style={{ "--i": i } as React.CSSProperties}
                className={["step", changed.includes(s.order) ? "is-changed" : "", reading === i ? "is-reading" : ""].join(" ")}
              >
                <span className="step-n">{s.order}</span>
                <div>
                  <p className="step-landmark" lang={lang}>
                    {s.landmark}
                  </p>
                  <p lang={lang}>{s.instruction}</p>
                  {(lang !== "en" || s.distance_m) && (
                    <p className="muted">
                      {[lang === "en" ? "" : s.instruction_en, s.distance_m ? `${s.distance_m} m` : ""]
                        .filter(Boolean)
                        .join(" · ")}
                    </p>
                  )}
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

          <div className="row row-split">
            {reading >= 0 ? (
              <button type="button" className="btn" onClick={stopReading}>
                Stop reading
              </button>
            ) : (
              <button type="button" className="btn" onClick={() => void readBack()}>
                Read it back again
              </button>
            )}
            <VoiceSpeed />
          </div>

          {message && (
            <p className="said" lang={lang} aria-live="polite" key={message}>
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
      </div>
    </main>
  );
}
