import { useEffect, useMemo, useRef } from "react";
import { reducedMotion } from "../lib/hooks";
import { layout } from "./RouteArt";

const S = 640;
const PAD = [120, 120, 120, 120] as const;

// One sign per landmark, each in a different language: the route a rider hears, standing up out of the street.
const SIGNS = [
  { lang: "ml", text: "ബസ് സ്റ്റോപ്പ്" },
  { lang: "hi", text: "मिल्मा बूथ" },
  { lang: "ta", text: "ரேஷன் கடை" },
  { lang: "kn", text: "ದೇವಸ್ಥಾನ" },
  { lang: "en", text: "Yellow wall" },
  { lang: "ml", text: "നീല ഗേറ്റ്" },
];

type XY = { x: number; y: number };

// Streets: every leg of the route, extended across the city, plus the parallel lanes beside it.
function streets(points: XY[]) {
  const lines: { d: string; main: boolean }[] = [];
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1];
    const b = points[i];
    const len = Math.hypot(b.x - a.x, b.y - a.y) || 1;
    const ux = (b.x - a.x) / len;
    const uy = (b.y - a.y) / len;
    for (const off of [-150, -75, 0, 75, 150]) {
      const ox = -uy * off;
      const oy = ux * off;
      const d = `M${(a.x + ox - ux * 900).toFixed(1)} ${(a.y + oy - uy * 900).toFixed(1)}L${(b.x + ox + ux * 900).toFixed(1)} ${(b.y + oy + uy * 900).toFixed(1)}`;
      lines.push({ d, main: off === 0 });
    }
  }
  return lines;
}

// The sample route as a night city seen from above at an angle, with a sign standing at each landmark.
export function City() {
  const { pts, steps } = useMemo(() => layout(S, S, PAD), []);
  const roads = useMemo(() => streets(steps), [steps]);
  const route = pts.map((p, i) => `${i ? "L" : "M"}${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(" ");
  const wrap = useRef<HTMLDivElement>(null);

  // The city leans a little toward the pointer.
  useEffect(() => {
    const el = wrap.current;
    if (!el || reducedMotion() || !matchMedia("(pointer: fine)").matches) return;
    const host = el.closest("section") ?? el;
    const move = (e: PointerEvent) => {
      el.style.setProperty("--px", ((e.clientX / innerWidth) * 2 - 1).toFixed(3));
      el.style.setProperty("--py", ((e.clientY / innerHeight) * 2 - 1).toFixed(3));
    };
    host.addEventListener("pointermove", move as EventListener);
    return () => host.removeEventListener("pointermove", move as EventListener);
  }, []);

  return (
    <div className="city" ref={wrap} aria-hidden="true">
      <div className="city-plane">
        <svg viewBox={`0 0 ${S} ${S}`} className="city-map">
          <defs>
            <filter id="glow" x="-20%" y="-20%" width="140%" height="140%">
              <feGaussianBlur stdDeviation="7" />
            </filter>
            <radialGradient id="pool" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#1d4fa8" stopOpacity="0.55" />
              <stop offset="100%" stopColor="#1d4fa8" stopOpacity="0" />
            </radialGradient>
            <pattern id="blocks" width="24" height="24" patternUnits="userSpaceOnUse">
              <circle cx="2" cy="2" r="1" fill="#ffffff" fillOpacity="0.09" />
            </pattern>
          </defs>
          <rect width={S} height={S} fill="url(#blocks)" />
          <circle cx={S / 2} cy={S / 2} r={S / 2} fill="url(#pool)" />
          {roads.map((r) => (
            <path key={r.d} d={r.d} className={r.main ? "road road-main" : "road"} />
          ))}
          <path d={route} className="trace trace-glow" pathLength={1} filter="url(#glow)" />
          <path d={route} className="trace" pathLength={1} />
          <path d={route} className="trace trace-core" pathLength={1} />
          {steps.map((s) => (
            <g key={s.n} transform={`translate(${s.x.toFixed(1)} ${s.y.toFixed(1)})`}>
              <circle r="15" className="foot-ring" style={{ "--f": s.frac } as React.CSSProperties} />
              <circle r="5" className="foot" style={{ "--f": s.frac } as React.CSSProperties} />
            </g>
          ))}
          {!reducedMotion() && (
            <g opacity="0">
              <set attributeName="opacity" to="1" begin="3s" />
              <animateMotion dur="12s" begin="3s" repeatCount="indefinite" path={route} />
              <circle r="16" className="rider-halo" />
              <circle r="6" className="rider" />
            </g>
          )}
        </svg>
        {steps.map((s, i) => (
          <div key={s.n} className="pole" style={{ left: `${(s.x / S) * 100}%`, top: `${(s.y / S) * 100}%` }}>
            <div className="pole-in" style={{ "--f": s.frac } as React.CSSProperties}>
              <span className={i === steps.length - 1 ? "plate plate-home" : "plate"} lang={SIGNS[i].lang}>
                <b>{s.n}</b>
                {SIGNS[i].text}
              </span>
              <i className="stick" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
