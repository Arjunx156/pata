import { useEffect, useRef, useState } from "react";
import { distance } from "../../shared/geo";
import type { Lang, Route, Spoken } from "../../shared/schema";
import { BackBar } from "../components/Brand";
import { HoldToTalk } from "../components/HoldToTalk";
import { LanguagePicker } from "../components/LanguagePicker";
import { MapView } from "../components/MapView";
import { SpeakingBars, VoiceSpeed, Working } from "../components/Voice";
import { ApiError, api } from "../lib/api";
import { buzz, useGeo, useWakeLock } from "../lib/hooks";
import { LINES, langInfo } from "../lib/langs";
import type { Clip } from "../lib/mic";
import { SAMPLE_SPOKEN } from "../lib/sample";
import { speak, speakAll, stopSpeaking } from "../lib/speech";

type Phase = "lang" | "loading" | "ready" | "following" | "arrived";
type LatLng = { lat: number; lng: number };

const TRIGGER_M = 30; // speak a step within this radius of its landmark
const HOME_M = 50; // speak the last-metres details within this radius of the gate
const SIM_SPEED = 9; // metres per second for the demo walk, faster than life

function fromRoute(route: Route, english: boolean): Spoken {
  const lm = route.last_metres;
  return {
    steps: route.steps.map((s) => ({ order: s.order, say: english ? s.instruction_en : s.instruction })),
    last_metres_say: [lm.gate, lm.floor, lm.bell, lm.notes].filter(Boolean).join(". "),
    gate: lm.gate,
    floor: lm.floor,
    bell: lm.bell,
  };
}

function cacheKey(route: Route, lang: Lang) {
  let h = 0;
  for (const ch of JSON.stringify(route.steps)) h = (h * 31 + ch.charCodeAt(0)) | 0;
  return `pata:spoken:${h}:${lang}`;
}

async function spokenFor(route: Route, lang: Lang): Promise<{ spoken: Spoken; voice: Lang; note: string }> {
  if (route.sample) return { spoken: SAMPLE_SPOKEN[lang], voice: lang, note: "" };
  if (lang === route.language) return { spoken: fromRoute(route, false), voice: lang, note: "" };
  const key = cacheKey(route, lang);
  try {
    const cached = localStorage.getItem(key);
    if (cached) return { spoken: JSON.parse(cached), voice: lang, note: "" };
  } catch {
    /* no cache, ask the server */
  }
  try {
    const spoken = await api.translate({ route, language: lang });
    try {
      localStorage.setItem(key, JSON.stringify(spoken));
    } catch {
      /* fine without a cache */
    }
    return { spoken, voice: lang, note: "" };
  } catch (err) {
    const why = err instanceof ApiError && err.kind === "offline" ? "there's no signal" : "the Gemini key isn't set here";
    return {
      spoken: fromRoute(route, true),
      voice: "en",
      note: `Pata can't translate right now because ${why}, so it will speak English.`,
    };
  }
}

// Walk the recorded trail at a steady pace, for demos away from the real street.
function useSimulatedWalk(route: Route, active: boolean, onPos: (p: LatLng) => void, pausedUntil: { current: number }) {
  const onPosRef = useRef(onPos);
  onPosRef.current = onPos;
  useEffect(() => {
    if (!active || route.trail.length < 2) return;
    const pts = route.trail;
    let seg = 1;
    let along = 0;
    onPosRef.current(pts[0]);
    const id = setInterval(() => {
      if (Date.now() < pausedUntil.current) return; // let each step be heard before moving on
      let step = SIM_SPEED * 0.5;
      while (seg < pts.length) {
        const len = distance(pts[seg - 1], pts[seg]);
        if (along + step < len) {
          along += step;
          const f = along / len;
          const a = pts[seg - 1];
          const b = pts[seg];
          onPosRef.current({ lat: a.lat + (b.lat - a.lat) * f, lng: a.lng + (b.lng - a.lng) * f });
          return;
        }
        step -= len - along;
        along = 0;
        seg++;
      }
      onPosRef.current(pts[pts.length - 1]);
      clearInterval(id);
    }, 500);
    return () => clearInterval(id);
  }, [active, route]);
}

type Props = { route: Route; onBack: () => void; initialLang?: Lang };

export function Follow({ route, onBack, initialLang }: Props) {
  const [phase, setPhase] = useState<Phase>(initialLang ? "loading" : "lang");
  const [voice, setVoice] = useState<Lang>("hi");
  const [spoken, setSpoken] = useState<Spoken | null>(null);
  const [note, setNote] = useState("");
  const [simulate, setSimulate] = useState(Boolean(route.sample));
  const [position, setPosition] = useState<LatLng | null>(null);
  const [next, setNext] = useState(1); // index of the next step to announce
  const [said, setSaid] = useState(""); // last thing Pata said, shown as a caption
  const [busy, setBusy] = useState(false);
  const [quick, setQuick] = useState(false);
  const [hint, setHint] = useState("");
  const [previewAt, setPreviewAt] = useState(-1);

  const steps = route.steps;
  const placed = steps.every((s) => s.lat !== null && s.lng !== null);
  const nextRef = useRef(1);
  const lastSaid = useRef(0);
  const phaseRef = useRef<Phase>(phase);
  const pausedUntil = useRef(0);
  const previewId = useRef(0);
  phaseRef.current = phase;

  const following = phase === "following";
  const geo = useGeo(following && !simulate && placed);
  useWakeLock(following);
  useSimulatedWalk(route, following && simulate, setPosition, pausedUntil);

  useEffect(() => {
    if (geo.position && !simulate) setPosition(geo.position);
  }, [geo.position, simulate]);

  // Asked by voice from the home page: the rider's language is already known.
  useEffect(() => {
    if (initialLang) void pick(initialLang, true);
  }, []);

  function say(text: string) {
    setSaid(text);
    pausedUntil.current = Date.now() + Math.min(6000, 1500 + text.length * 60);
    void speak(text, voice);
  }

  const sayFor = (i: number) => spoken?.steps.find((s) => s.order === steps[i]?.order)?.say ?? steps[i]?.instruction_en ?? "";

  function arrive() {
    if (!spoken || phaseRef.current === "arrived") return;
    phaseRef.current = "arrived";
    setPhase("arrived");
    buzz([90, 70, 90, 70, 240]);
    // Speak everything, but caption only the arrival line: the last metres sit below it.
    const line = `${LINES[voice].arrived} ${sayFor(steps.length - 1)}`;
    say(`${line} ${spoken.last_metres_say}`);
    setSaid(line);
  }

  function announce(i: number, skipped: boolean) {
    lastSaid.current = i;
    nextRef.current = i + 1;
    setNext(i + 1);
    if (steps[i].turn === "arrive" || i === steps.length - 1) return arrive();
    buzz([45, 60, 45]);
    say(skipped ? `${LINES[voice].skipped} ${sayFor(i)}` : sayFor(i));
  }

  // Trigger steps in order on a radius; if a later landmark is reached first, skip ahead.
  useEffect(() => {
    if (!position || phaseRef.current !== "following" || !placed) return;
    const from = nextRef.current;
    for (let j = steps.length - 1; j >= from; j--) {
      const s = steps[j];
      if (s.lat !== null && s.lng !== null && distance(position, { lat: s.lat, lng: s.lng }) < TRIGGER_M) {
        announce(j, j > from);
        return;
      }
    }
    if (route.gate && from >= steps.length - 1 && distance(position, route.gate) < HOME_M) arrive();
  }, [position]);

  async function pick(l: Lang, quiet = false) {
    setPhase("loading");
    const res = await spokenFor(route, l);
    setSpoken(res.spoken);
    setVoice(res.voice);
    setNote(res.note);
    setPhase("ready");
    if (!quiet) void speak(LINES[res.voice].chosen, res.voice);
  }

  // Hear every step before setting off, with each one lit up as it plays.
  async function preview() {
    if (!spoken) return;
    const id = ++previewId.current;
    await speakAll(
      [...spoken.steps.map((s) => s.say), spoken.last_metres_say],
      voice,
      () => previewId.current !== id,
      setPreviewAt,
    );
    if (previewId.current === id) setPreviewAt(-1);
  }

  function stopPreview() {
    previewId.current++;
    stopSpeaking();
    setPreviewAt(-1);
  }

  async function start() {
    if (!spoken) return;
    previewId.current++;
    setPreviewAt(-1);
    nextRef.current = 1;
    lastSaid.current = 0;
    setNext(1);
    setPhase("following");
    pausedUntil.current = Date.now() + 6000;
    const first = sayFor(0);
    setSaid(first);
    buzz(40);
    await speakAll([LINES[voice].followStart, first], voice, () => phaseRef.current !== "following");
  }

  function moveTo(i: number) {
    if (i < 0 || i >= steps.length) return;
    announce(i, false);
  }

  function answerQuick(kind: "repeat" | "gate" | "floor" | "bell") {
    if (!spoken) return;
    if (kind === "repeat") return say(phase === "arrived" ? spoken.last_metres_say : sayFor(lastSaid.current));
    say(spoken[kind] || LINES[voice].notMentioned);
  }

  async function ask(clip: Clip) {
    setBusy(true);
    setHint("");
    try {
      const res = await api.ask({
        route,
        language: voice,
        step: steps[lastSaid.current].order,
        audio: clip.audio,
        mimeType: clip.mimeType,
      });
      setQuick(false);
      if (res.intent === "repeat") answerQuick("repeat");
      else if (res.intent === "next") moveTo(nextRef.current);
      else if (res.intent === "previous") moveTo(Math.max(0, lastSaid.current - 1));
      else if (res.intent === "question") say(res.answer || LINES[voice].notMentioned);
      else {
        say(LINES[voice].sayAgain);
        setQuick(true);
      }
    } catch (err) {
      setQuick(true);
      setHint(
        err instanceof ApiError && err.kind === "key"
          ? "Voice questions need the Gemini key on this server. Tap a question instead."
          : "Couldn't reach Pata just now. Tap a question instead.",
      );
    } finally {
      setBusy(false);
    }
  }

  const sampleTag = route.sample ? <span className="tag">Sample route in Kochi, made up for the demo</span> : null;

  if (phase === "lang" || phase === "loading") {
    return (
      <main className="screen enter">
        <BackBar onBack={onBack} extra={sampleTag} />
        {phase === "lang" ? (
          <LanguagePicker question="Which language should I speak?" onPick={(l) => void pick(l)} />
        ) : (
          <section className="stack" aria-live="polite">
            <Working />
            <p className="title">Getting the directions ready in your language…</p>
          </section>
        )}
      </main>
    );
  }

  const current = Math.max(0, next - 1); // the step on screen right now
  const upcoming = steps[next];
  const away =
    position && upcoming && upcoming.lat !== null && upcoming.lng !== null
      ? Math.round(distance(position, { lat: upcoming.lat, lng: upcoming.lng }))
      : null;
  const toGate = away === null ? null : away + steps.slice(next + 1).reduce((sum, s) => sum + (s.distance_m ?? 0), 0);
  const total = steps.reduce((sum, s) => sum + (s.distance_m ?? 0), 0);
  const theirWords = route.language !== voice ? steps[current]?.source_text : "";
  const facts = spoken
    ? (
        [
          [LINES[voice].gateLabel, spoken.gate],
          [LINES[voice].floorLabel, spoken.floor],
          [LINES[voice].bellLabel, spoken.bell],
        ] as const
      ).filter(([, v]) => v)
    : [];

  return (
    <main className="screen screen-map screen-follow">
      <BackBar onBack={onBack} extra={sampleTag} />
      <MapView
        trail={route.trail}
        steps={steps}
        position={position}
        activeStep={phase === "arrived" ? steps.at(-1)?.order : following ? (upcoming?.order ?? steps.length) : undefined}
        follow={following || phase === "arrived"}
        draw
        label="Map of the route with your position"
      />
      <div className="panel">
        {note && <p className="note">{note}</p>}
        {!simulate && geo.error && <p className="note">{geo.error}</p>}

        {phase === "ready" && spoken && (
          <section className="stack enter">
            <div>
              <h1 className="title">{steps.length} steps to the gate</h1>
              <p className="muted">
                {total ? `About ${total} m. ` : ""}Put one earphone in. Each step plays as you reach it, in{" "}
                {langInfo(voice).english}.
              </p>
            </div>
            <ol className="preview">
              {spoken.steps.map((s, i) => (
                <li key={s.order} style={{ "--i": i } as React.CSSProperties} className={previewAt === i ? "is-reading" : ""}>
                  <span className="step-n">{s.order}</span>
                  <span lang={voice}>{s.say}</span>
                </li>
              ))}
            </ol>
            <div className="row row-split">
              <button type="button" className="btn" onClick={() => (previewAt >= 0 ? stopPreview() : void preview())}>
                {previewAt >= 0 ? "Stop" : "Hear the whole way first"}
              </button>
              <VoiceSpeed />
            </div>
            <label className="check">
              <input type="checkbox" checked={simulate} onChange={(e) => setSimulate(e.target.checked)} />
              <span>Demo walk: move along the route automatically instead of using GPS</span>
            </label>
            <button type="button" className="btn btn-primary btn-big" onClick={() => void start()}>
              Start
            </button>
          </section>
        )}

        {(following || phase === "arrived") && (
          <section className="now" aria-live="polite">
            <div className="rail" role="img" aria-label={`Step ${current + 1} of ${steps.length}`}>
              {steps.map((s, i) => (
                <i
                  key={s.order}
                  className={phase === "arrived" || i < current ? "done" : i === current ? "now" : ""}
                  style={{ "--i": i } as React.CSSProperties}
                />
              ))}
            </div>
            <p className="rail-k">
              {phase === "arrived" ? "Arrived" : `Step ${current + 1} of ${steps.length}`}
              {toGate !== null && phase !== "arrived" ? ` · ${toGate} m to the gate` : ""}
              {simulate ? " · demo walk" : ""}
            </p>
            <div className="caption">
              <SpeakingBars />
              <p className="now-said" lang={voice} key={said}>
                {said}
              </p>
            </div>
            {theirWords && phase !== "arrived" && (
              <p className="words" key={`w${current}`}>
                <span className="words-k">In their words, in {langInfo(route.language).english}</span>
                <span lang={route.language}>“{theirWords}”</span>
              </p>
            )}

            {phase === "arrived" ? (
              <div className="arrival">
                {facts.length > 0 && (
                  <dl className="facts">
                    {facts.map(([k, v]) => (
                      <div key={k}>
                        <dt lang={voice}>{k}</dt>
                        <dd lang={voice}>{v}</dd>
                      </div>
                    ))}
                  </dl>
                )}
                <p className="arrived" lang={voice}>
                  {spoken?.last_metres_say}
                </p>
              </div>
            ) : (
              upcoming && (
                <p className="muted">
                  Next: {upcoming.instruction_en}
                  {away !== null ? ` · ${away} m away` : ""}
                </p>
              )
            )}
            {(!placed || quick) && phase === "following" && (
              <button type="button" className="btn" onClick={() => moveTo(nextRef.current)}>
                Next step
              </button>
            )}
            {quick && (
              <div className="quick">
                <button type="button" className="btn" onClick={() => answerQuick("repeat")}>
                  Say it again
                </button>
                <button type="button" className="btn" onClick={() => answerQuick("gate")}>
                  Which gate?
                </button>
                <button type="button" className="btn" onClick={() => answerQuick("floor")}>
                  Which floor?
                </button>
                <button type="button" className="btn" onClick={() => answerQuick("bell")}>
                  Which bell?
                </button>
              </div>
            )}
            {hint && <p className="note">{hint}</p>}
          </section>
        )}

        {(following || phase === "arrived") && (
          <HoldToTalk
            variant="tall"
            label="Hold to ask: “which gate?”"
            busyLabel="Finding the answer…"
            busy={busy}
            onClip={(c) => void ask(c)}
            onMicError={() => {
              setQuick(true);
              setHint("The microphone is blocked, so tap a question instead.");
            }}
          />
        )}
      </div>
    </main>
  );
}
