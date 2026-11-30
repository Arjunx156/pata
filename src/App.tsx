import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { api } from "./lib/api";
import { reducedMotion } from "./lib/hooks";
import { loadMyRoute, routeFromHash, saveMyRoute } from "./lib/link";
import { SAMPLE_ROUTE } from "./lib/sample";
import type { Screen } from "./lib/screen";
import { stopSpeaking } from "./lib/speech";
import { Home } from "./screens/Home";

// The home page loads first; the other screens arrive in the background before anyone needs them.
const load = {
  record: () => import("./screens/Record"),
  review: () => import("./screens/Review"),
  share: () => import("./screens/Share"),
  follow: () => import("./screens/Follow"),
};
const Record = lazy(() => load.record().then((m) => ({ default: m.Record })));
const Review = lazy(() => load.review().then((m) => ({ default: m.Review })));
const Share = lazy(() => load.share().then((m) => ({ default: m.Share })));
const Follow = lazy(() => load.follow().then((m) => ({ default: m.Follow })));

const isRouteHash = (hash: string) => hash === "#sample" || /[#&]r=/.test(hash);

function fromUrl(): Screen {
  if (location.hash === "#sample") return { name: "follow", route: SAMPLE_ROUTE, from: "link" };
  const linked = routeFromHash(location.hash);
  return linked ? { name: "follow", route: linked, from: "link" } : { name: "home" };
}

// Cross-fade between screens where the browser supports it; instant everywhere else.
function transition(update: () => void, direction: "forward" | "back") {
  if (!document.startViewTransition || reducedMotion()) return update();
  document.documentElement.dataset.nav = direction;
  document.startViewTransition(() => flushSync(update));
}

export function App() {
  const [screen, setScreen] = useState<Screen>(fromUrl);
  const [keySet, setKeySet] = useState<boolean | null>(null);
  const stack = useRef<Screen[]>([screen]);
  const at = useRef(0);
  const mine = loadMyRoute();

  useEffect(() => {
    history.replaceState({ pata: 0 }, "");
    void api.health().then((h) => setKeySet(h?.keySet ?? false));

    // The phone's back button walks back through Pata's screens instead of leaving the site.
    const onPop = (e: PopStateEvent) => {
      const i = e.state?.pata;
      if (typeof i === "number" && stack.current[i]) {
        stopSpeaking();
        const direction = i < at.current ? "back" : "forward";
        at.current = i;
        transition(() => setScreen(stack.current[i]), direction);
      } else if (isRouteHash(location.hash)) {
        // A new Pata link opened in this tab.
        stopSpeaking();
        const next = fromUrl();
        at.current += 1;
        stack.current = [...stack.current.slice(0, at.current), next];
        history.replaceState({ pata: at.current }, "");
        transition(() => setScreen(next), "forward");
      }
    };
    window.addEventListener("popstate", onPop);

    const warm = () => {
      for (const l of Object.values(load)) void l();
    };
    const idle = typeof requestIdleCallback === "function" ? requestIdleCallback(warm) : window.setTimeout(warm, 1500);
    return () => {
      window.removeEventListener("popstate", onPop);
      if (typeof cancelIdleCallback === "function") cancelIdleCallback(idle);
      else clearTimeout(idle);
    };
  }, []);

  async function go(next: Screen) {
    stopSpeaking();
    if (next.name !== "home") await load[next.name]().catch(() => {});
    at.current += 1;
    stack.current = [...stack.current.slice(0, at.current), next];
    history.pushState({ pata: at.current }, "", location.pathname);
    transition(
      () => {
        setScreen(next);
        window.scrollTo(0, 0);
      },
      next.name === "home" ? "back" : "forward",
    );
  }

  // Update the current screen in place, without a new history entry.
  function replace(next: Screen) {
    stack.current[at.current] = next;
    setScreen(next);
  }

  const home = () => void go({ name: "home" });

  let view: React.ReactNode;
  switch (screen.name) {
    case "record":
      view = (
        <Record
          initialLang={screen.lang}
          onBack={home}
          onDone={(route, unclear) => void go({ name: "review", route, unclear })}
        />
      );
      break;
    case "review":
      view = (
        <Review
          route={screen.route}
          unclear={screen.unclear}
          onBack={home}
          onChange={(route) => replace({ ...screen, route, unclear: [] })}
          onConfirm={() => {
            saveMyRoute(screen.route);
            void go({ name: "share", route: screen.route });
          }}
        />
      );
      break;
    case "share":
      view = (
        <Share
          route={screen.route}
          onBack={home}
          onEdit={() => void go({ name: "review", route: screen.route, unclear: [] })}
          onPreview={() => void go({ name: "follow", route: screen.route, from: "share" })}
        />
      );
      break;
    case "follow":
      view = (
        <Follow
          key={screen.route.created_at}
          route={screen.route}
          initialLang={screen.lang}
          onBack={() => (screen.from === "share" ? void go({ name: "share", route: screen.route }) : home())}
        />
      );
      break;
    default:
      view = <Home keySet={keySet} mine={mine} go={(s) => void go(s)} />;
  }

  return (
    <Suspense
      fallback={
        <main className="screen">
          <p className="muted">Opening…</p>
        </main>
      }
    >
      {view}
    </Suspense>
  );
}
