import { compressToEncodedURIComponent, decompressFromEncodedURIComponent } from "lz-string";
import { Route } from "../../shared/schema";

// The whole route rides in the URL fragment, which browsers never send to a server.
export function routeLink(route: Route) {
  return `${location.origin}/#r=${compressToEncodedURIComponent(JSON.stringify(route))}`;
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
