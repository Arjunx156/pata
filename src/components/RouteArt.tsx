import { useId, useMemo } from "react";
import { reducedMotion } from "../lib/hooks";
import { SAMPLE_ROUTE } from "../lib/sample";

type XY = { x: number; y: number };

const M_PER_DEG = 111_320;
// Padding is top, right, bottom, left. The hero leaves its lower band clear for the road sign.
const SIZES = {
  hero: { w: 600, h: 520, pad: [64, 72, 156, 72] },
  mini: { w: 300, h: 236, pad: [28, 28, 28, 28] },
} as const;
type Pad = readonly [number, number, number, number];

// Project the sample route's real Kochi geometry into an SVG box, keeping its true shape.
export function layout(w: number, h: number, [pt, pr, pb, pl]: Pad) {
  const trail = SAMPLE_ROUTE.trail;
  const lats = trail.map((p) => p.lat);
  const lngs = trail.map((p) => p.lng);
  const [minLat, maxLat, minLng, maxLng] = [Math.min(...lats), Math.max(...lats), Math.min(...lngs), Math.max(...lngs)];
  const k = Math.cos((((minLat + maxLat) / 2) * Math.PI) / 180);
  const s = Math.min((w - pl - pr) / ((maxLng - minLng) * k), (h - pt - pb) / (maxLat - minLat));
  const ox = pl + (w - pl - pr - (maxLng - minLng) * k * s) / 2;
  const oy = pt + (h - pt - pb - (maxLat - minLat) * s) / 2;
  const at = (lat: number, lng: number): XY => ({ x: ox + (lng - minLng) * k * s, y: oy + (maxLat - lat) * s });

  const pts = trail.map((p) => at(p.lat, p.lng));
  const cum = pts.map(() => 0);
  for (let i = 1; i < pts.length; i++) cum[i] = cum[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
  const total = cum[cum.length - 1];
  const steps = SAMPLE_ROUTE.steps.map((st) => {
    const idx = Math.max(
      0,
      trail.findIndex((p) => p.lat === st.lat && p.lng === st.lng),
    );
    return { n: st.order, ...pts[idx], idx, frac: cum[idx] / total };
  });
  return { pts, steps, pxPerMetre: s / M_PER_DEG };
}

const DROP = "M0 0C-4-8-15-14-15-27a15 15 0 1 1 30 0c0 13-11 19-15 27z";

const pathOf = (pts: XY[]) => pts.map((p, i) => `${i ? "L" : "M"}${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(" ");

// The sample route as a drawing: the hero's centrepiece, and a smaller one inside the phone.
export function RouteArt({ variant = "hero", upto }: { variant?: "hero" | "mini"; upto?: number }) {
  const { w, h, pad } = SIZES[variant];
  const { pts, steps, pxPerMetre } = useMemo(() => layout(w, h, pad), [w, h, pad]);
  const grid = useId();
  const shown = upto ? steps.slice(0, upto) : steps;
  const end = shown[shown.length - 1];
  const d = pathOf(pts.slice(0, end.idx + 1));
  const hero = variant === "hero";
  const r = hero ? 13 : 10;
  const scale = Math.round(100 * pxPerMetre);
  const moving = hero && !reducedMotion();

  return (
    <svg className={`art art-${variant}`} viewBox={`0 0 ${w} ${h}`} aria-hidden="true">
      <defs>
        <pattern id={grid} width="18" height="18" patternUnits="userSpaceOnUse">
          <circle cx="2" cy="2" r="1.3" className="art-dot" />
        </pattern>
      </defs>
      <rect width={w} height={h} fill={`url(#${grid})`} />
      <path d={d} className="art-casing" pathLength={1} />
      <path d={d} className="art-route" pathLength={1} />
      {shown.map((s) => (
        <g key={s.n} transform={`translate(${s.x.toFixed(1)} ${s.y.toFixed(1)})`}>
          <g
            className={s.n === steps.length ? "art-pin art-pin-drop" : "art-pin"}
            style={{ "--f": s.frac } as React.CSSProperties}
          >
            {s.n === steps.length ? (
              // The home is a dropped pin, so it never hides the landmark just before it.
              <g transform={`scale(${r / 13})`}>
                <path className="art-pin-gate" d={DROP} />
                <text y={-27} dy="0.36em">
                  {s.n}
                </text>
              </g>
            ) : (
              <>
                <circle r={r} />
                <text dy="0.36em">{s.n}</text>
              </>
            )}
          </g>
        </g>
      ))}
      {hero && (
        <>
          <text className="art-label" x={steps[0].x + 22} y={steps[0].y + 5}>
            Bus stop, main road
          </text>
          <text className="art-label art-label-gate" x={end.x - 20} y={end.y + 34} textAnchor="end">
            Blue gate, home
          </text>
          <g className="art-scale" transform={`translate(${pad[3]} 40)`}>
            <line x1="0" x2={scale} y1="0" y2="0" />
            <line x1="0" x2="0" y1="-5" y2="5" />
            <line x1={scale} x2={scale} y1="-5" y2="5" />
            <text x={scale / 2} y="-10" textAnchor="middle">
              100 m
            </text>
          </g>
        </>
      )}
      {moving && (
        <circle r="7" className="art-rider" opacity="0">
          <set attributeName="opacity" to="1" begin="3.4s" />
          <animateMotion dur="14s" begin="3.4s" repeatCount="indefinite" path={d} />
        </circle>
      )}
      {!hero && <circle cx={end.x} cy={end.y} r="6" className="art-live" />}
    </svg>
  );
}
