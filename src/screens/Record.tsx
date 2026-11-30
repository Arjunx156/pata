import { useEffect, useRef, useState } from "react";
import type { Lang, Route, TrailPoint } from "../../shared/schema";
import { BackBar } from "../components/Brand";
import { LanguagePicker } from "../components/LanguagePicker";
import { MapView } from "../components/MapView";
import { Wave, Working } from "../components/Voice";
import { ApiError, api, failureText } from "../lib/api";
import { buzz, useGeo, useWakeLock } from "../lib/hooks";
import { LINES } from "../lib/langs";
import { type Clip, type Mic, MicError, openMic } from "../lib/mic";
import { speak } from "../lib/speech";

type Phase = "lang" | "ready" | "recording" | "processing" | "failed";
type Pending = Clip & { trail: TrailPoint[]; language: Lang };

const PENDING = "pata:pending";
const SILENCE_S = 10;
const MAX_S = 180;

const fmt = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

function loadPending(): Pending | null {
  try {
    return JSON.parse(localStorage.getItem(PENDING) ?? "null");
  } catch {
    return null;
  }
}

type Props = { onDone: (route: Route, unclear: string[]) => void; onBack: () => void; initialLang?: Lang };

export function Record({ onDone, onBack, initialLang }: Props) {
  const [lang, setLang] = useState<Lang>(initialLang ?? "ml");
  const [phase, setPhase] = useState<Phase>(initialLang ? "ready" : "lang");
  const [levels, setLevels] = useState<number[]>([]);
  const [trail, setTrail] = useState<TrailPoint[]>([]);
  const [pins, setPins] = useState<{ lat: number; lng: number }[]>([]);
  const [elapsed, setElapsed] = useState(0);
  const [error, setError] = useState("");
  const [pending, setPending] = useState<Pending | null>(loadPending);

  const mic = useRef<Mic | null>(null);
  const trailRef = useRef<TrailPoint[]>([]);
  const quietSince = useRef(0);
  const speaking = useRef(false);
  const geo = useGeo(phase === "ready" || phase === "recording");
  useWakeLock(phase === "recording");

  // Asked by voice: the language is already known, so go straight to the instructions.
  useEffect(() => {
    if (initialLang) void speak(LINES[initialLang].recordIntro, initialLang);
  }, []);

  // Log a GPS fix against the recording clock, so words and places line up.
  useEffect(() => {
    if (phase !== "recording" || !geo.position || !mic.current) return;
    const p = { t: mic.current.elapsed(), lat: geo.position.lat, lng: geo.position.lng };
    trailRef.current = [...trailRef.current, p];
    setTrail(trailRef.current);
  }, [geo.position, phase]);

  useEffect(() => {
    if (phase !== "recording") return;
    const id = setInterval(() => {
      const t = mic.current?.elapsed() ?? 0;
      setElapsed(t);
      if (t >= MAX_S) void stop(); // a longer walk would not fit one upload
    }, 500);
    return () => clearInterval(id);
  }, [phase]);

  async function send(clip: Pending) {
    setPhase("processing");
    setError("");
    try {
      const { route, unclear } = await api.route(clip);
      localStorage.removeItem(PENDING);
      setPending(null);
      onDone(route, unclear);
    } catch (err) {
      const kind = err instanceof ApiError ? err.kind : "failed";
      if (kind === "offline") {
        try {
          localStorage.setItem(PENDING, JSON.stringify(clip));
        } catch {
          /* too large to keep; the retry button still holds it in memory */
        }
        setPending(clip);
        void speak(LINES[clip.language].savedOffline, clip.language);
        setError(LINES[clip.language].savedOffline);
      } else {
        setError(failureText[kind]);
      }
      setPhase("failed");
    }
  }

  useEffect(() => {
    if (!pending || phase !== "failed") return;
    const retry = () => void send(pending);
    window.addEventListener("online", retry);
    return () => window.removeEventListener("online", retry);
  });

  function onLevel(l: number) {
    setLevels((v) => [...v.slice(-47), l]);
    const m = mic.current;
    if (!m) return;
    const now = m.elapsed();
    const loud = l > 0.12;
    if (loud) {
      // A new utterance after a pause: drop a pin where it was said.
      if (now - quietSince.current > 1.2 && quietSince.current > 0) {
        const last = trailRef.current[trailRef.current.length - 1];
        if (last) {
          setPins((p) => [...p, { lat: last.lat, lng: last.lng }]);
          buzz(25);
        }
      }
      quietSince.current = 0;
    } else if (quietSince.current === 0) {
      quietSince.current = now;
    } else if (now - quietSince.current > SILENCE_S && !speaking.current) {
      speaking.current = true;
      quietSince.current = now;
      void speak(LINES[lang].keepGoing, lang).then(() => (speaking.current = false));
    }
  }

  async function start() {
    setError("");
    try {
      trailRef.current = geo.position ? [{ t: 0, lat: geo.position.lat, lng: geo.position.lng }] : [];
      setTrail(trailRef.current);
      setPins([]);
      setLevels([]);
      quietSince.current = 0;
      mic.current = await openMic(onLevel);
      setPhase("recording");
    } catch (err) {
      setError(
        err instanceof MicError && err.kind === "denied"
          ? "Pata needs the microphone to hear the way. Allow it in your browser's site settings, then tap Start again."
          : "This browser can't record audio. Try Chrome on Android or Safari on iPhone.",
      );
    }
  }

  async function stop() {
    const m = mic.current;
    mic.current = null;
    if (!m) return;
    const clip = await m.stop();
    void send({ ...clip, trail: trailRef.current, language: lang });
  }

  function pick(l: Lang) {
    setLang(l);
    setPhase("ready");
    void speak(`${LINES[l].chosen} ${LINES[l].recordIntro}`, l);
  }

  if (phase === "lang") {
    return (
      <main className="screen enter">
        <BackBar onBack={onBack} />
        <LanguagePicker question="Which language will you speak?" onPick={pick} />
        {pending && (
          <div className="note">
            <p>A recording from earlier is saved on this phone and hasn't been sent yet.</p>
            <button type="button" className="btn" onClick={() => void send(pending)}>
              Send it now
            </button>
          </div>
        )}
      </main>
    );
  }

  return (
    <main className="screen screen-map">
      <BackBar onBack={onBack} />
      <MapView
        trail={trail}
        pins={pins}
        position={geo.position}
        follow={phase === "recording"}
        label="Map of the path you're walking"
      />
      <div className="panel">
        {geo.error && <p className="note">{geo.error}</p>}

        {phase === "ready" && (
          <section className="stack enter">
            <h1 className="title">Walk to your gate, and talk</h1>
            <p className="said" lang={lang}>
              {LINES[lang].recordIntro}
            </p>
            <p className="muted">
              {geo.position ? `Location found, accurate to about ${Math.round(geo.accuracy ?? 0)} m.` : "Finding your location…"}
            </p>
            <button type="button" className="btn btn-primary btn-big" onClick={() => void start()}>
              Start walking and talking
            </button>
          </section>
        )}

        {phase === "recording" && (
          <section className="stack enter">
            <div className="rec">
              <span className="rec-dot" aria-hidden="true" />
              <span className="rec-time">{fmt(elapsed)}</span>
              <span className="rec-pins" key={pins.length}>
                {pins.length} {pins.length === 1 ? "place" : "places"} pinned
              </span>
            </div>
            <Wave levels={levels} bars={48} />
            <p className="muted">
              {pins.length === 0
                ? "Say each landmark as you pass it. Pata pins it where you said it. Up to 3 minutes."
                : "Keep going. Pata pins each landmark the moment you start speaking."}
            </p>
            <button type="button" className="btn btn-primary btn-big" onClick={() => void stop()}>
              I'm at my gate
            </button>
          </section>
        )}

        {phase === "processing" && (
          <section className="stack enter" aria-live="polite">
            <Working />
            <p className="title">Reading your directions…</p>
            <p className="muted">Gemini is turning what you said into steps, and Pata is pinning each one on your path.</p>
          </section>
        )}

        {phase === "failed" && (
          <section className="stack enter" aria-live="assertive">
            <p className="said">{error}</p>
            {pending && (
              <button type="button" className="btn btn-primary" onClick={() => void send(pending)}>
                Try sending again
              </button>
            )}
            <button type="button" className="btn" onClick={() => setPhase("ready")}>
              Record again
            </button>
          </section>
        )}

        {error && phase === "ready" && (
          <p className="note" role="alert">
            {error}
          </p>
        )}
      </div>
    </main>
  );
}
