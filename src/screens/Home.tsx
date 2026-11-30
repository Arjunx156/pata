import QRCode from "qrcode";
import { useEffect, useRef, useState } from "react";
import type { Intent, Lang, Route } from "../../shared/schema";
import { Logo } from "../components/Brand";
import { City } from "../components/City";
import { GateCard } from "../components/GateCard";
import { HoldToTalk } from "../components/HoldToTalk";
import { RouteArt } from "../components/RouteArt";
import { ApiError, api } from "../lib/api";
import { reducedMotion } from "../lib/hooks";
import { LINES } from "../lib/langs";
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

const CHAPTERS = [
  {
    who: "Household",
    title: "Walk it once, out loud",
    body: "Start on the main road and walk to your gate, saying each landmark as you pass it, in the language you think in. Pata drops a pin the moment you speak, so every word lands where you said it.",
  },
  {
    who: "Household",
    title: "Fix it by voice",
    body: "Pata reads the whole way back to you. Hold the button and say “No, the gate is green.” It changes that one step and reads it back to check.",
  },
  {
    who: "Household",
    title: "Share one link",
    body: "Send it on WhatsApp, or print a card for the gate. The route lives inside the link itself, so Pata keeps no record of where you live.",
  },
  {
    who: "Rider",
    title: "Hear it in your language",
    body: "The rider picks Hindi, or any of five languages. Each turn plays as they reach its landmark. They hold the screen, ask “which gate?”, and hear the household's own answer.",
  },
];

const TRAITS = [
  ["Push to talk", "Pata listens only while you hold the button, so traffic and pressure cookers stay out of it."],
  [
    "Turns play by themselves",
    "Each step speaks within 30 metres of its landmark. Reach a later one first and Pata skips ahead and says so.",
  ],
  [
    "Answers from their words only",
    "Ask “is there a dog?” and Pata answers from what the household said, or tells you they didn't mention it.",
  ],
  [
    "Made for weak signal",
    "Once opened, the app keeps working offline, and a walk recorded without signal waits on the phone until it can send.",
  ],
  ["Nothing to leak", "The route lives inside the link. Pata's server keeps no recordings and no home locations."],
  [
    "A slower voice, big captions",
    "A slower voice for elderly parents and noisy roads, and every line Pata says is on screen too.",
  ],
] as const;

// "Home", in each language Pata speaks: the one word every set of directions ends on.
const HOME_WORDS = [
  { lang: "en", text: "home" },
  { lang: "hi", text: "घर" },
  { lang: "ml", text: "വീട്" },
  { lang: "ta", text: "வீடு" },
  { lang: "kn", text: "ಮನೆ" },
];

const WAYS = [
  { lang: "ml", text: "വീട്ടിലേക്കുള്ള വഴി" },
  { lang: "hi", text: "घर का रास्ता" },
  { lang: "ta", text: "வீட்டுக்கு வழி" },
  { lang: "kn", text: "ಮನೆಯ ದಾರಿ" },
  { lang: "en", text: "the way home" },
];

function Kinetic() {
  const [at, setAt] = useState(0);
  const box = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (reducedMotion()) return;
    const id = setInterval(() => setAt((v) => (v + 1) % HOME_WORDS.length), 2400);
    return () => clearInterval(id);
  }, []);
  // The box takes the width of the word showing, so "once." always sits right after it.
  useEffect(() => {
    const fit = () => {
      const el = box.current;
      const word = el?.children[at] as HTMLElement | undefined;
      if (el && word) el.style.width = `${word.offsetWidth}px`;
    };
    fit();
    void document.fonts.ready.then(fit);
  }, [at]);
  return (
    <span className="kin" aria-hidden="true" ref={box}>
      {HOME_WORDS.map((w, i) => (
        <span key={w.lang} lang={w.lang} className={i === at ? "is-on" : ""}>
          {w.text}
        </span>
      ))}
      <i key={at} />
    </span>
  );
}

// Counts up once, the first time the number scrolls into view.
function Count({ to }: { to: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  const [value, setValue] = useState(() => (reducedMotion() ? to : 0));
  useEffect(() => {
    const el = ref.current;
    if (!el || reducedMotion()) return;
    let raf = 0;
    const io = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting) return;
        io.disconnect();
        const t0 = performance.now();
        const tick = (t: number) => {
          const k = Math.min(1, (t - t0) / 1500);
          setValue(Math.round(to * (1 - (1 - k) ** 3)));
          if (k < 1) raf = requestAnimationFrame(tick);
        };
        raf = requestAnimationFrame(tick);
      },
      { threshold: 0.5 },
    );
    io.observe(el);
    return () => {
      io.disconnect();
      cancelAnimationFrame(raf);
    };
  }, [to]);
  return <span ref={ref}>{value}</span>;
}

// A soft light that follows the pointer across a dark section.
function spot(e: React.PointerEvent<HTMLElement>) {
  const r = e.currentTarget.getBoundingClientRect();
  e.currentTarget.style.setProperty("--sx", `${e.clientX - r.left}px`);
  e.currentTarget.style.setProperty("--sy", `${e.clientY - r.top}px`);
}

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

function scrollToId(id: string) {
  document.getElementById(id)?.scrollIntoView({ behavior: reducedMotion() ? "auto" : "smooth", block: "start" });
}

export function Home({ keySet, mine, go }: Props) {
  const [scrolled, setScrolled] = useState(false);
  const [onDark, setOnDark] = useState(false);
  const [qr, setQr] = useState("");
  const chapters = useRef<(HTMLLIElement | null)[]>([]);
  const [active, setActive] = useState(0);

  useEffect(() => {
    // The glass nav turns dark while it floats over the dark section, so it never reads as muddy grey.
    const onScroll = () => {
      setScrolled(window.scrollY > 8);
      const darks = [...document.querySelectorAll("[data-dark]")].map((el) => el.getBoundingClientRect());
      setOnDark(darks.some((r) => r.top <= 36 && r.bottom >= 36));
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    QRCode.toDataURL(`${location.origin}/#sample`, {
      margin: 1,
      width: 360,
      errorCorrectionLevel: "M",
      color: { dark: "#111418", light: "#ffffff" },
    })
      .then(setQr)
      .catch(() => setQr(""));
  }, []);

  // The chapter crossing the middle of the screen drives the phone beside it.
  useEffect(() => {
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) if (e.isIntersecting) setActive(Number((e.target as HTMLElement).dataset.i));
      },
      { rootMargin: "-45% 0px -45% 0px" },
    );
    for (const el of chapters.current) if (el) io.observe(el);
    return () => io.disconnect();
  }, []);

  const record = () => go({ name: "record" });
  const sample = () => go({ name: "follow", route: SAMPLE_ROUTE, from: "home" });
  const jump = (id: string) => (e: React.MouseEvent) => {
    e.preventDefault();
    scrollToId(id);
  };

  return (
    <div className="home">
      <header className={["nav", scrolled ? "is-scrolled" : "", onDark ? "on-dark" : ""].join(" ")}>
        <div className="nav-in">
          <a className="nav-brand" href="/" onClick={jump("top")}>
            <Logo />
            <span className="brandmark">Pata</span>
            <span className="nav-gloss" lang="hi">
              पता · address
            </span>
          </a>
          <nav className="nav-links" aria-label="Sections">
            <a href="#how" onClick={jump("how")}>
              How it works
            </a>
            <a href="#why" onClick={jump("why")}>
              Why it matters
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

      <main>
        <section className="hero" id="top" data-dark onPointerMove={spot}>
          <div className="hero-copy">
            <h1 className="hero-title" aria-label="Say the way to your home once.">
              <span>Say the way to</span>{" "}
              <span>
                your <Kinetic /> once.
              </span>
            </h1>
            <p className="hero-lede">
              Every rider hears it in their own language, turn by turn, and can ask “which gate?” out loud. No typing, no app to
              install, no calls.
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
                This server has no Gemini key, so recording and voice questions are off. The sample route works fully. To turn the
                rest on, set GEMINI_API_KEY in .env and restart.
              </p>
            ) : (
              <TellPata mine={mine} go={go} />
            )}
          </div>
          <div className="hero-art">
            <City />
          </div>
        </section>

        <div className="marquee" aria-hidden="true">
          <div className="marquee-track">
            {[0, 1].map((k) => (
              <div className="marquee-set" key={k}>
                {WAYS.map((w) => (
                  <span key={w.lang} lang={w.lang}>
                    {w.text}
                    <i />
                  </span>
                ))}
              </div>
            ))}
          </div>
        </div>

        <section className="story" id="how" aria-labelledby="how-title">
          <div className="section-head">
            <h2 className="h2" id="how-title">
              Two people, two languages, no typing.
            </h2>
            <p className="section-lede">
              The household speaks the way once, in theirs. The rider hears it in their own. Here is the whole journey.
            </p>
          </div>
          <div className="story-grid">
            <ol className="chapters" style={{ "--progress": (active + 1) / CHAPTERS.length } as React.CSSProperties}>
              {CHAPTERS.map((c, i) => (
                <li
                  key={c.title}
                  ref={(el) => {
                    chapters.current[i] = el;
                  }}
                  data-i={i}
                  className={i === active ? "chapter is-active" : "chapter"}
                >
                  <p className="chapter-who">
                    {i + 1} · {c.who}
                  </p>
                  <h3 className="h3">{c.title}</h3>
                  <p className="chapter-body">{c.body}</p>
                  <div className="chapter-phone">
                    <Phone scenes={[i]} active={i === active ? i : -1} qr={qr} />
                  </div>
                </li>
              ))}
            </ol>
            <div className="story-stage">
              <Phone scenes={[0, 1, 2, 3]} active={active} qr={qr} />
            </div>
          </div>
        </section>

        <section className="why" id="why" aria-labelledby="why-title" data-dark onPointerMove={spot}>
          <div className="section-head">
            <h2 className="h2" id="why-title">
              Every home in India is explained out loud, again and again.
            </h2>
            <p className="section-lede">
              An elderly parent gives directions on the phone to a rider on a moving bike, new to the city, who may not share
              their language. The call takes three tries. Then the next rider calls.
            </p>
          </div>
          <dl className="stats">
            <div className="stat">
              <dt>
                <span aria-hidden="true">
                  $<Count to={10} />–<Count to={14} /> bn
                </span>
                <span className="sr-only">$10–14 bn</span>
              </dt>
              <dd>
                lost in India every year to poor addressing, about half a percent of GDP.
                <span className="stat-src">Delhivery and MIT</span>
              </dd>
            </div>
            <div className="stat">
              <dt>1 crore</dt>
              <dd>
                gig workers in 2024-25 whose work is finding homes, heading for 2.35 crore by 2029-30.
                <span className="stat-src">NITI Aayog</span>
              </dd>
            </div>
            <div className="stat">
              <dt>
                <span aria-hidden="true">
                  <Count to={30} />%
                </span>
                <span className="sr-only">30%</span>
              </dt>
              <dd>
                of delivery cost in India is the last mile, against 10 to 12% where addresses are structured.
                <span className="stat-src">Industry estimates</span>
              </dd>
            </div>
          </dl>
        </section>

        <section className="street" aria-labelledby="street-title">
          <div className="section-head">
            <h2 className="h2" id="street-title">
              Built for the lane, not the lab.
            </h2>
          </div>
          <div className="traits">
            {TRAITS.map(([title, body]) => (
              <div className="trait" key={title}>
                <h3 className="trait-title">{title}</h3>
                <p>{body}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="cta" aria-labelledby="cta-title">
          <div className="cta-in">
            <div className="cta-copy">
              <h2 className="cta-title" id="cta-title">
                Hear it in your language.
              </h2>
              <p className="cta-langs">
                <span lang="ml">മലയാളം</span>
                <span lang="hi">हिन्दी</span>
                <span lang="ta">தமிழ்</span>
                <span lang="kn">ಕನ್ನಡ</span>
                <span>English</span>
              </p>
              <div className="cta-actions">
                <button type="button" className="btn btn-invert btn-big" onClick={record}>
                  Record the way to my home
                </button>
                <button type="button" className="btn btn-ghost btn-big" onClick={sample}>
                  Follow a sample route
                </button>
              </div>
            </div>
            {qr && (
              <figure className="cta-qr">
                <img src={qr} alt="QR code that opens the sample route" width={168} height={168} />
                <figcaption>Scan to try the sample route on your phone</figcaption>
              </figure>
            )}
          </div>
        </section>
      </main>

      <footer className="footer">
        <div className="footer-in">
          <p className="footer-brand">
            <Logo size={22} />
            <span className="brandmark">Pata</span>
          </p>
          <p>
            Engineered by Arjun Krishnan for India Runs on Voice, a hackathon by Scaler and Wispr Flow, 2026. Map data ©
            OpenStreetMap contributors.
          </p>
          <a href="https://github.com/Arjunx156/pata" target="_blank" rel="noreferrer">
            Source on GitHub
          </a>
        </div>
      </footer>
    </div>
  );
}

function TellPata({ mine, go }: { mine: Route | null; go: Go }) {
  const [busy, setBusy] = useState(false);
  const [reply, setReply] = useState<{ text: string; lang: Lang } | null>(null);
  const [error, setError] = useState("");
  const [tryAt, setTryAt] = useState(0);

  useEffect(() => {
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
      <p className="tell-k">Or just say it, in any of five languages</p>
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
          Try{" "}
          <span key={tryAt} lang={example.lang}>
            “{example.text}”
          </span>
        </p>
      )}
    </div>
  );
}

// An illustrated phone for the story. Purely visual: the chapter text beside it says the same.
function Phone({ scenes, active, qr }: { scenes: number[]; active: number; qr: string }) {
  return (
    <div className="phone" aria-hidden="true">
      <div className="phone-screen">
        {scenes.map((n) => (
          <div key={n} className={n === active ? "scene is-on" : "scene"}>
            {n === 0 && <SceneWalk />}
            {n === 1 && <SceneFix />}
            {n === 2 && <SceneShare qr={qr} />}
            {n === 3 && <SceneRide />}
          </div>
        ))}
      </div>
    </div>
  );
}

function SceneWalk() {
  return (
    <>
      <div className="ph-map">
        <RouteArt variant="mini" upto={3} />
      </div>
      <div className="ph-body">
        <div className="ph-rec">
          <span className="rec-dot" />
          <b>0:41</b>
          <span className="ph-wave">
            {Array.from({ length: 22 }, (_, i) => (
              <i key={i} style={{ "--i": i } as React.CSSProperties} />
            ))}
          </span>
        </div>
        <p className="ph-said" lang="ml">
          “{SAMPLE_ROUTE.steps[1].source_text}”
        </p>
        <p className="ph-muted">3 places pinned so far</p>
        <div className="ph-btn">I'm at my gate</div>
      </div>
    </>
  );
}

function SceneFix() {
  return (
    <div className="ph-body">
      <p className="ph-title">Is this the way?</p>
      <ol className="ph-steps">
        {SAMPLE_ROUTE.steps.slice(3).map((s) => (
          <li key={s.order} className={s.turn === "arrive" ? "is-changed" : ""}>
            <span className="ph-n">{s.order}</span>
            <span>
              {s.turn === "arrive" ? (
                <span className="ph-lm" lang="ml">
                  <s>നീല ഗേറ്റ്</s> <ins>പച്ച ഗേറ്റ്</ins>
                </span>
              ) : (
                <span className="ph-lm" lang="ml">
                  {s.landmark}
                </span>
              )}
              <small>{s.turn === "arrive" ? "The green gate on the left is the home." : s.instruction_en}</small>
            </span>
          </li>
        ))}
      </ol>
      <div className="ph-heard" lang="ml">
        “ഗേറ്റ് നീലയല്ല, പച്ചയാണ്”
      </div>
      <p className="ph-said" lang="ml">
        ശരി, ഗേറ്റ് പച്ചയാക്കി. ഇപ്പോൾ ശരിയാണോ?
      </p>
      <div className="ph-hold">
        <span className="ph-mic" />
        Hold and say what to change
      </div>
    </div>
  );
}

function SceneShare({ qr }: { qr: string }) {
  return (
    <div className="ph-body">
      <p className="ph-title">Your link is ready</p>
      <div className="ph-bubble">
        <p lang="ml">{LINES.ml.shareText}</p>
        <p className="ph-link">pata-voice.vercel.app/#r=N4IgLg…</p>
      </div>
      <div className="ph-card">
        <GateCard qr={qr} compact />
      </div>
    </div>
  );
}

function SceneRide() {
  return (
    <div className="ph-body ph-ride">
      <div className="ph-rail">
        {SAMPLE_ROUTE.steps.map((s) => (
          <i key={s.order} className={s.order === 1 ? "done" : s.order === 2 ? "now" : ""} />
        ))}
      </div>
      <p className="ph-step">
        Step 2 of 6 · <span lang="hi">हिन्दी</span>
      </p>
      <p className="ph-big" lang="hi">
        {SAMPLE_SPOKEN.hi.steps[1].say}
      </p>
      <p className="ph-words">
        <span>In their words</span>
        <span lang="ml">“{SAMPLE_ROUTE.steps[1].source_text}”</span>
      </p>
      <div className="ph-q" lang="hi">
        कौन सा गेट है?
      </div>
      <div className="ph-a" lang="hi">
        {SAMPLE_SPOKEN.hi.gate}।
      </div>
      <div className="ph-hold ph-hold-tall">
        <span className="ph-mic" />
        Hold to ask
      </div>
    </div>
  );
}
