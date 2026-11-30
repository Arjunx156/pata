import { compressToEncodedURIComponent, decompressFromEncodedURIComponent } from "lz-string";
import { Route, type TrailPoint } from "../../shared/schema";

const M_PER_DEG = 111_320;
const TOLERANCE_M = 3;

// A walk logs a GPS fix every second or so, but the link only needs the path's shape. Douglas-Peucker keeps
// every corner to within 3 m, and the shorter link keeps the gate card's QR code coarse enough to scan.
export function thinTrail(trail: TrailPoint[]): TrailPoint[] {
  if (trail.length <= 2) return trail;
  const cos = Math.cos((trail[0].lat * Math.PI) / 180);
  const xy = trail.map((p) => ({ x: p.lng * M_PER_DEG * cos, y: p.lat * M_PER_DEG }));
  const keep = trail.map((_, i) => i === 0 || i === trail.length - 1);
  const spans: [number, number][] = [[0, trail.length - 1]];
  for (let span = spans.pop(); span; span = spans.pop()) {
    const [a, b] = span;
    const dx = xy[b].x - xy[a].x;
    const dy = xy[b].y - xy[a].y;
    const len = Math.hypot(dx, dy);
    let far = -1;
    let most = TOLERANCE_M;
    for (let i = a + 1; i < b; i++) {
      const off =
        len === 0
          ? Math.hypot(xy[i].x - xy[a].x, xy[i].y - xy[a].y)
          : Math.abs(dx * (xy[a].y - xy[i].y) - dy * (xy[a].x - xy[i].x)) / len;
      if (off > most) {
        most = off;
        far = i;
      }
    }
    if (far > 0) {
      keep[far] = true;
      spans.push([a, far], [far, b]);
    }
  }
  const round = (v: number, places: number) => Math.round(v * 10 ** places) / 10 ** places;
  return trail.filter((_, i) => keep[i]).map((p) => ({ t: round(p.t, 1), lat: round(p.lat, 5), lng: round(p.lng, 5) }));
}

// The whole route rides in the URL fragment, which browsers never send to a server.
export function routeLink(route: Route) {
  const slim = { ...route, trail: thinTrail(route.trail) };
  return `${location.origin}/#r=${compressToEncodedURIComponent(JSON.stringify(slim))}`;
}

export function routeFromHash(hash: string): Route | null {
  const m = hash.match(/[#&]r=([^&]+)/);
  if (!m) return null;
  try {
    const parsed = Route.safeParse(JSON.parse(decompressFromEncodedURIComponent(m[1]) ?? "null"));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

const MINE = "pata:my-route";

export function saveMyRoute(route: Route) {
  try {
    localStorage.setItem(MINE, JSON.stringify(route));
  } catch {
    /* storage full or blocked: the link still works */
  }
}

export function loadMyRoute(): Route | null {
  try {
    const parsed = Route.safeParse(JSON.parse(localStorage.getItem(MINE) ?? "null"));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}
