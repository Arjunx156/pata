import { useEffect, useState } from "react";
import type { Route } from "../shared/schema";
import { api } from "./lib/api";
import { loadMyRoute, routeFromHash, saveMyRoute } from "./lib/link";
import { SAMPLE_ROUTE } from "./lib/sample";
import { stopSpeaking } from "./lib/speech";
import { Follow } from "./screens/Follow";
import { Record } from "./screens/Record";
import { Review } from "./screens/Review";
import { Share } from "./screens/Share";

type Screen =
  | { name: "home" }
  | { name: "record" }
  | { name: "review"; route: Route; unclear: string[] }
  | { name: "share"; route: Route }
  | { name: "follow"; route: Route; from: "link" | "home" | "share" };

function initial(): Screen {
  const linked = routeFromHash(location.hash);
  return linked ? { name: "follow", route: linked, from: "link" } : { name: "home" };
}

export function App() {
  const [screen, setScreen] = useState<Screen>(initial);
  const [keySet, setKeySet] = useState<boolean | null>(null);
  const mine = loadMyRoute();

  useEffect(() => {
    void api.health().then((h) => setKeySet(h?.keySet ?? false));
    const onHash = () => setScreen(initial());
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);

  function go(next: Screen) {
    stopSpeaking();
    if (next.name === "home" && location.hash) history.replaceState(null, "", location.pathname);
    setScreen(next);
    window.scrollTo(0, 0);
  }

  const home = () => go({ name: "home" });

  switch (screen.name) {
    case "record":
      return <Record onBack={home} onDone={(route, unclear) => go({ name: "review", route, unclear })} />;
    case "review":
      return (
        <Review
          route={screen.route}
          unclear={screen.unclear}
          onBack={home}
          onChange={(route) => setScreen({ ...screen, route, unclear: [] })}
          onConfirm={() => {
            saveMyRoute(screen.route);
            go({ name: "share", route: screen.route });
          }}
        />
      );
    case "share":
      return (
        <Share
          route={screen.route}
          onBack={home}
          onEdit={() => go({ name: "review", route: screen.route, unclear: [] })}
          onPreview={() => go({ name: "follow", route: screen.route, from: "share" })}
        />
      );
    case "follow":
      return (
        <Follow
          key={screen.route.created_at}
          route={screen.route}
          onBack={() => (screen.from === "share" ? go({ name: "share", route: screen.route }) : home())}
        />
      );
    default:
      return (
        <main className="screen home">
          <header className="brand">
            <p className="wordmark">Pata</p>
            <p className="muted" lang="hi">
              पता · address
            </p>
          </header>
          <section className="stack">
            <h1 className="display">Say the way to your home once. Every rider hears it in their own language.</h1>
            <p className="lede">
              Walk from the main road to your gate, describing the way aloud in Malayalam, Hindi, Tamil, Kannada or English. Pata
              pins each landmark where you said it and gives you one link. Whoever opens it hears each turn as they reach it, and
              can ask “which gate?” out loud.
            </p>
            <button type="button" className="btn btn-primary btn-big" onClick={() => go({ name: "record" })}>
              Record the way to my home
            </button>
            {mine && (
              <button type="button" className="btn" onClick={() => go({ name: "share", route: mine })}>
                Open my saved route
              </button>
            )}
            <button type="button" className="btn" onClick={() => go({ name: "follow", route: SAMPLE_ROUTE, from: "home" })}>
              Follow a sample route as a rider
            </button>
            {keySet === false && (
              <p className="note">
                This server has no Gemini key, so recording and voice questions are off. The sample route works fully. To turn the
                rest on, set GEMINI_API_KEY in .env and restart.
              </p>
            )}
          </section>
          <footer className="foot muted">
            Engineered by Arjun Krishnan for India Runs on Voice, 2026. Map data © OpenStreetMap contributors.
          </footer>
        </main>
      );
  }
}
