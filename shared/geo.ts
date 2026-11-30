import type { TrailPoint } from "./schema.js";

type LatLng = { lat: number; lng: number };

const R = 6371000;
const rad = (d: number) => (d * Math.PI) / 180;

export function distance(a: LatLng, b: LatLng): number {
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

// Where the speaker was at second t, interpolated between GPS fixes.
export function positionAt(trail: TrailPoint[], t: number): LatLng | null {
  if (trail.length === 0) return null;
  if (t <= trail[0].t) return trail[0];
  for (let i = 1; i < trail.length; i++) {
    const a = trail[i - 1];
    const b = trail[i];
    if (t <= b.t) {
      const f = b.t === a.t ? 0 : (t - a.t) / (b.t - a.t);
      return { lat: a.lat + (b.lat - a.lat) * f, lng: a.lng + (b.lng - a.lng) * f };
    }
  }
  return trail[trail.length - 1];
}

// Distance walked along the trail between two times.
export function trailDistance(trail: TrailPoint[], from: number, to: number): number {
  const pts = [positionAt(trail, from), ...trail.filter((p) => p.t > from && p.t < to), positionAt(trail, to)];
  let d = 0;
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1];
    const b = pts[i];
    if (a && b) d += distance(a, b);
  }
  return d;
}

// Keep the link short: drop fixes closer than minGap metres, round to ~1 m.
export function simplify(trail: TrailPoint[], minGap = 12): TrailPoint[] {
  const out: TrailPoint[] = [];
  for (const p of trail) {
    const last = out[out.length - 1];
    if (!last || distance(last, p) >= minGap) out.push(p);
  }
  const end = trail[trail.length - 1];
  if (end && out[out.length - 1] !== end) out.push(end);
  return out.map((p) => ({ t: Math.round(p.t), lat: +p.lat.toFixed(5), lng: +p.lng.toFixed(5) }));
}
