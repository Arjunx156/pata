import QRCode from "qrcode";
import { useEffect, useState } from "react";
import type { Intent, Lang, Route } from "../../shared/schema";
import { Logo } from "../components/Brand";
import { HoldToTalk } from "../components/HoldToTalk";
import { ApiError, api } from "../lib/api";
import { reducedMotion } from "../lib/hooks";
import type { Clip } from "../lib/mic";
import { SAMPLE_ROUTE, SAMPLE_SPOKEN } from "../lib/sample";
import type { Go } from "../lib/screen";
import { speak } from "../lib/speech";

type Props = { keySet: boolean | null; mine: Route | null; go: Go };

const TRY: { lang: Lang; text: string }[] = [
  { lang: "ml", text: "എന്റെ വീട്ടിലേക്കുള്ള വഴി റെക്കോർഡ് ചെയ്യണം" },
  { lang: "hi", text: "मैं डिलीवरी राइडर हूँ, रास्ता दिखाओ" },
  { lang: "ta", text: "இது எப்படி வேலை செய்யுது?" },
  { lang: "kn", text: "ನನ್ನ ಮನೆಯ ದಾರಿ ಹೇಳಬೇಕು" },
  { lang: "en", text: "Show me my saved link" },
];

const STEPS = [
  {
    who: "Household",
    title: "Walk it once, out loud",
    body: "Start on the main road and walk to your gate, saying each landmark as you pass it, in the language you think in. Every word is pinned where you said it.",
  },
  {
    who: "Household",
    title: "Fix it by voice",
    body: "Pata reads the whole way back. Hold the button and say “No, the gate is green.” It changes that one step and reads it back to check.",
  },
  {
    who: "Household",
    title: "Share one link",
    body: "Send it on WhatsApp, or print a card for the gate. The route lives inside the link, so Pata keeps no record of where you live.",
  },
  {
    who: "Rider",
    title: "Hear it in their language",
    body: "Each turn plays as the rider reaches its landmark. They hold the screen, ask “which gate?”, and hear the household's own answer.",
  },
];

const DETAILS = [
  ["Push to talk", "Pata listens only while you hold the button, so traffic and pressure cookers stay out of it."],
  [
    "Turns play by themselves",
    "Each step speaks within 30 metres of its landmark. Reach a later one first and Pata skips ahead and says so.",
  ],
  [
    "Answers from their words only",
    "Ask “is there a dog?” and Pata answers from what the household said, or says they didn't mention it.",
  ],
  [
    "Made for weak signal",
    "Once opened, the app works offline, and a walk recorded without signal waits on the phone until it can send.",
  ],
  ["Nothing to leak", "The route lives inside the link. The server keeps no recordings and no home locations."],
  [
    "A slower voice, big captions",
    "A slower voice for elderly parents and noisy roads, and every line Pata says is on screen too.",
  ],
] as const;

// The page reads as one walk: each section is a stop, and the last one is the gate.
const STOPS = [
  { id: "top", label: "Main road" },
  { id: "how", label: "How it works" },
  { id: "why", label: "Why" },
  { id: "details", label: "Details" },
  { id: "gate", label: "Your gate" },
];

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

function scrollToId(id: string) {
  document.getElementById(id)?.scrollIntoView({ behavior: reducedMotion() ? "auto" : "smooth", block: "start" });
}

function jump(id: string) {
  return (e: React.MouseEvent) => {
    e.preventDefault();
    scrollToId(id);
  };
}

export function Home({ keySet, mine, go }: Props) {
  const [scrolled, setScrolled] = useState(false);
  const [qr, setQr] = useState("");

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    QRCode.toDataURL(`${location.origin}/#sample`, {
      margin: 0,
      width: 360,
      errorCorrectionLevel: "M",
      color: { dark: "#0f0f0f", light: "#ffffff" },
    })
      .then(setQr)
      .catch(() => setQr(""));
  }, []);

  const record = () => go({ name: "record" });
  const sample = () => go({ name: "follow", route: SAMPLE_ROUTE, from: "home" });

  return (
    <div className="home">
      <header className={scrolled ? "nav is-scrolled" : "nav"}>
        <div className="wrap nav-in">
          <a className="nav-brand" href="/" onClick={jump("top")}>
            <Logo size={24} />
            <span className="brandmark">Pata</span>
            <span className="nav-gloss" lang="hi">
              पता, address
            </span>
          </a>
          <nav className="nav-links" aria-label="Sections">
            <a href="#how" onClick={jump("how")}>
              How it works
            </a>
            <a href="#why" onClick={jump("why")}>
              Why
            </a>
            <a href="https://github.com/Arjunx156/pata" target="_blank" rel="noreferrer">
              Code
            </a>
          </nav>
          <button type="button" className="btn btn-primary btn-small" onClick={record}>
            Record my way
          </button>
        </div>
      </header>

      <Walk />

      <main>
        <section className="wrap hero" id="top" aria-labelledby="hero-title">
          <h1 className="hero-title" id="hero-title">
            Say the way to your home once.
          </h1>
          <div className="hero-grid">
            <div className="hero-copy">
              <p className="hero-lede">
                Pata turns a household's spoken directions into a link. Every rider hears them in their own language, turn by
                turn, and can ask “which gate?” out loud. No typing, no app to install, no calls.
              </p>
              <div className="hero-actions">
                <button type="button" className="btn btn-primary btn-big" onClick={record}>
                  Record the way to my home
                </button>
                <button type="button" className="btn btn-big" onClick={sample}>
                  Follow a sample route
                </button>
              </div>
              {mine && (
                <button type="button" className="text-btn" onClick={() => go({ name: "share", route: mine })}>
                  Open my saved route
                </button>
              )}
              {keySet === false ? (
                <p className="note">
                  This server has no Gemini key, so recording and voice questions are off. The sample route works fully. To turn
                  the rest on, set GEMINI_API_KEY in .env and restart.
                </p>
              ) : (
                <TellPata mine={mine} go={go} />
              )}
            </div>
            <Sheet />
          </div>
        </section>

        <section className="wrap band" id="how" aria-labelledby="how-title">
          <div className="band-head">
            <h2 className="h2" id="how-title">
              Two people, two languages, no typing.
            </h2>
            <p className="band-lede">
              The household speaks the way once, in theirs. The rider hears it in their own. This is the whole journey.
            </p>
          </div>
          <ol className="steps-row">
            {STEPS.map((s, i) => (
              <li key={s.title}>
                <p className="kicker">
                  <span>{i + 1}</span>
                  {s.who}
                </p>
                <h3 className="h3">{s.title}</h3>
                <p>{s.body}</p>
              </li>
            ))}
          </ol>
        </section>

        <section className="wrap band" id="why" aria-labelledby="why-title">
          <div className="band-head">
            <h2 className="h2" id="why-title">
              Every home in India is explained out loud, again and again.
            </h2>
            <p className="band-lede">
              An elderly parent gives directions on the phone to a rider on a moving bike, new to the city, who may not share
              their language. The call takes three tries. Then the next rider calls.
            </p>
          </div>
          <dl className="figures">
            <div>
              <dt>$10–14 bn</dt>
              <dd>
                lost in India every year to poor addressing, about half a percent of GDP.
                <cite>Delhivery and MIT</cite>
              </dd>
            </div>
            <div>
              <dt>1 crore</dt>
              <dd>
                gig workers in 2024-25 whose work is finding homes, heading for 2.35 crore by 2029-30.
                <cite>NITI Aayog</cite>
              </dd>
            </div>
            <div>
              <dt>30%</dt>
              <dd>
                of delivery cost in India is the last mile, against 10 to 12% where addresses are structured.
                <cite>Industry estimates</cite>
              </dd>
            </div>
          </dl>
        </section>

        <section className="wrap band" id="details" aria-labelledby="details-title">
          <div className="band-head">
            <h2 className="h2" id="details-title">
              Built for the lane, not the lab.
            </h2>
          </div>
          <dl className="details">
            {DETAILS.map(([title, body]) => (
              <div key={title}>
                <dt>{title}</dt>
                <dd>{body}</dd>
              </div>
            ))}
          </dl>
        </section>

        <section className="gate" id="gate" aria-labelledby="gate-title">
          <div className="wrap gate-in">
            <div className="gate-copy">
              <h2 className="gate-title" id="gate-title">
                Hear it in your language.
              </h2>
              <p className="gate-langs">
                <span lang="ml">മലയാളം</span>
                <span lang="hi">हिन्दी</span>
                <span lang="ta">தமிழ்</span>
                <span lang="kn">ಕನ್ನಡ</span>
                <span>English</span>
              </p>
              <div className="gate-actions">
                <button type="button" className="btn btn-invert btn-big" onClick={record}>
                  Record the way to my home
                </button>
                <button type="button" className="btn btn-ghost btn-big" onClick={sample}>
                  Follow a sample route
                </button>
              </div>
            </div>
            {qr && (
              <figure className="gate-qr">
                <img src={qr} alt="QR code that opens the sample route" width={152} height={152} />
                <figcaption>Scan to try the sample route on your phone</figcaption>
              </figure>
            )}
          </div>
        </section>
      </main>

      <footer className="wrap footer">
        <p>
          Engineered by Arjun Krishnan for India Runs on Voice, a hackathon by Scaler and Wispr Flow, 2026. Map data ©
          OpenStreetMap contributors.
        </p>
        <a href="https://github.com/Arjunx156/pata" target="_blank" rel="noreferrer">
          Source on GitHub
        </a>
      </footer>
    </div>
  );
}

// The sample route as a rider hears it: Hindi on top, the household's Malayalam beneath. Tap a line to hear it.
function Sheet() {
  const [playing, setPlaying] = useState(-1);
  const hi = SAMPLE_SPOKEN.hi.steps;

  async function play(i: number) {
    setPlaying(i);
    await Promise.race([speak(hi[i].say, "hi"), wait(9000)]);
    setPlaying((v) => (v === i ? -1 : v));
  }

  return (
    <figure className="sheet">
      <figcaption className="sheet-head">
        <span>A real route, as the rider hears it</span>
        <span>Spoken in Malayalam, heard in Hindi</span>
      </figcaption>
      <ol>
        {SAMPLE_ROUTE.steps.map((s, i) => (
          <li key={s.order}>
            <button
              type="button"
              className={i === playing ? "sheet-row is-playing" : "sheet-row"}
              onClick={() => void play(i)}
              aria-label={`Play step ${s.order} in Hindi`}
            >
              <span className="sheet-n">{s.order}</span>
              <span className="sheet-text">
                <span className="sheet-say" lang="hi">
                  {hi[i].say}
                </span>
                <span className="sheet-src" lang="ml">
                  {s.source_text}
                </span>
              </span>
              <span className="sheet-play" aria-hidden="true">
                {i === playing ? "Playing" : "Play"}
              </span>
            </button>
          </li>
        ))}
      </ol>
    </figure>
  );
}

// A line down the margin that fills as you scroll, with a stop for each section.
function Walk() {
  const [progress, setProgress] = useState(0);
  const [marks, setMarks] = useState<number[]>([]);

  useEffect(() => {
    const max = () => Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    const measure = () =>
      setMarks(
        STOPS.map((s) => {
          const el = document.getElementById(s.id);
          return el ? Math.min(1, (el.getBoundingClientRect().top + window.scrollY) / max()) : 0;
        }),
      );
    const onScroll = () => setProgress(Math.min(1, window.scrollY / max()));
    measure();
    onScroll();
    const ro = new ResizeObserver(() => {
      measure();
      onScroll();
    });
    ro.observe(document.body);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      ro.disconnect();
      window.removeEventListener("scroll", onScroll);
    };
  }, []);

  let here = 0;
  marks.forEach((m, i) => {
    if (progress >= m - 0.002) here = i;
  });

  return (
    <nav className="walk" aria-label="Page sections" style={{ "--p": progress } as React.CSSProperties}>
      <span className="walk-line" />
      {STOPS.map((s, i) => (
        <a
          key={s.id}
          href={`#${s.id}`}
          onClick={jump(s.id)}
          className={i === here ? "walk-stop is-here" : "walk-stop"}
          style={{ "--at": marks[i] ?? 0 } as React.CSSProperties}
          aria-current={i === here ? "location" : undefined}
        >
          {s.label}
        </a>
      ))}
      <span className="walk-dot" />
    </nav>
  );
}

function TellPata({ mine, go }: { mine: Route | null; go: Go }) {
  const [busy, setBusy] = useState(false);
  const [reply, setReply] = useState<{ text: string; lang: Lang } | null>(null);
  const [error, setError] = useState("");
  const [tryAt, setTryAt] = useState(0);

  useEffect(() => {
    if (reducedMotion()) return;
    const id = setInterval(() => setTryAt((v) => (v + 1) % TRY.length), 3400);
    return () => clearInterval(id);
  }, []);

  function act(res: Intent) {
    if (res.action === "record") go({ name: "record", lang: res.language });
    else if (res.action === "follow") go({ name: "follow", route: SAMPLE_ROUTE, from: "home", lang: res.language });
    else if (res.action === "open_mine") go(mine ? { name: "share", route: mine } : { name: "record", lang: res.language });
    else if (res.action === "explain") scrollToId("how");
  }

  async function onClip(clip: Clip) {
    setBusy(true);
    setError("");
    setReply(null);
    let res: Intent;
    try {
      res = await api.intent({ audio: clip.audio, mimeType: clip.mimeType, hasSaved: Boolean(mine) });
    } catch (err) {
      const kind = err instanceof ApiError ? err.kind : "failed";
      setError(
        kind === "key"
          ? "Voice needs the Gemini key on this server. The buttons above still work."
          : kind === "offline"
            ? "No signal right now. The buttons above still work."
            : "Pata couldn't make that out. Hold and try again.",
      );
      return;
    } finally {
      setBusy(false);
    }
    setReply({ text: res.reply, lang: res.language });
    // Let Pata finish its reply before moving on, but never wait on a voice that never ends.
    await Promise.race([speak(res.reply, res.language), wait(6000)]);
    act(res);
  }

  const example = TRY[tryAt];
  return (
    <div className="tell">
      <p className="tell-k">Or just say what you need, in any of five languages</p>
      <HoldToTalk
        variant="pill"
        label="Hold and say what you need"
        busyLabel="Understanding…"
        busy={busy}
        onClip={(c) => void onClip(c)}
        onMicError={() => setError("Pata needs the microphone to hear you. Allow it in your browser's site settings.")}
      />
      <p className="tell-line" aria-live="polite">
        {error ? (
          <span className="tell-error">{error}</span>
        ) : reply ? (
          <span className="tell-reply" lang={reply.lang}>
            {reply.text}
          </span>
        ) : null}
      </p>
      {!error && !reply && (
        <p className="tell-try" aria-hidden="true">
          Try saying{" "}
          <span key={tryAt} lang={example.lang}>
            “{example.text}”
          </span>
        </p>
      )}
    </div>
  );
}
