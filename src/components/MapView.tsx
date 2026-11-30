import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { useEffect, useRef } from "react";
import type { Step, TrailPoint } from "../../shared/schema";
import { reducedMotion } from "../lib/hooks";

type LatLng = { lat: number; lng: number };

type Props = {
  trail: TrailPoint[];
  steps?: Step[];
  pins?: LatLng[];
  position?: LatLng | null;
  activeStep?: number;
  follow?: boolean;
  label: string;
  draw?: boolean; // draw the route in once, for a finished route
};

const SIGN = "#0f0f0f";

const stepIcon = (n: number, state: "done" | "active" | "next", delay: number | null) =>
  L.divIcon({
    className: `pin pin-${state}`,
    html: `<span${delay === null ? "" : ` class="pop" style="animation-delay:${delay}ms"`}>${n}</span>`,
    iconSize: [30, 30],
    iconAnchor: [15, 15],
  });

const liveIcon = (pop: boolean) =>
  L.divIcon({ className: "live-pin", html: `<span${pop ? ' class="pop"' : ""}></span>`, iconSize: [18, 18], iconAnchor: [9, 9] });

const meIcon = () => L.divIcon({ className: "me", html: "<span></span>", iconSize: [22, 22], iconAnchor: [11, 11] });

// Animate a freshly added SVG line from start to end, then hand it back to Leaflet untouched.
function drawIn(path: SVGPathElement) {
  const len = path.getTotalLength();
  if (!len) return;
  path.style.strokeDasharray = `${len}`;
  path.style.strokeDashoffset = `${len}`;
  path.getBoundingClientRect();
  path.style.transition = "stroke-dashoffset 1.6s cubic-bezier(0.65, 0, 0.35, 1) 0.15s";
  path.style.strokeDashoffset = "0";
  path.addEventListener(
    "transitionend",
    () => {
      path.style.strokeDasharray = "";
      path.style.strokeDashoffset = "";
      path.style.transition = "";
    },
    { once: true },
  );
}

export function MapView({ trail, steps = [], pins = [], position, activeStep, follow, label, draw = false }: Props) {
  const el = useRef<HTMLDivElement>(null);
  const map = useRef<L.Map | null>(null);
  const line = useRef<L.Polyline | null>(null);
  const marks = useRef<L.LayerGroup | null>(null);
  const me = useRef<L.Marker | null>(null);
  const fitted = useRef(false);
  const popped = useRef(false);
  const shownPins = useRef(0);

  useEffect(() => {
    if (!el.current || map.current) return;
    const m = L.map(el.current, { zoomControl: false, attributionControl: true }).setView([10.0, 76.3], 15);
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 19,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
    }).addTo(m);
    marks.current = L.layerGroup().addTo(m);
    map.current = m;
    return () => {
      m.remove();
      map.current = null;
      line.current = null;
      me.current = null;
      fitted.current = false;
      popped.current = false;
      shownPins.current = 0;
    };
  }, []);

  // The route line: drawn in once for a finished route, extended in place while recording.
  useEffect(() => {
    const m = map.current;
    if (!m) return;
    const pts = trail.map((p) => [p.lat, p.lng] as [number, number]);
    if (pts.length < 2) {
      line.current?.remove();
      line.current = null;
      return;
    }
    if (!fitted.current && !follow) {
      m.fitBounds(L.latLngBounds(pts), { padding: [36, 36], animate: false });
      fitted.current = true;
    }
    if (line.current) {
      line.current.setLatLngs(pts);
      return;
    }
    line.current = L.polyline(pts, {
      color: SIGN,
      weight: 6,
      opacity: 0.92,
      lineCap: "round",
      lineJoin: "round",
      className: "trail",
    }).addTo(m);
    const path = line.current.getElement();
    if (draw && path instanceof SVGPathElement && !reducedMotion()) drawIn(path);
  }, [trail, draw, follow]);

  // Numbered landmarks pop in once; after that they only change state as the rider moves on.
  useEffect(() => {
    const g = marks.current;
    if (!g) return;
    g.clearLayers();
    const pop = !popped.current && !reducedMotion();
    steps.forEach((s, i) => {
      if (s.lat === null || s.lng === null) return;
      const state =
        activeStep === undefined ? "next" : s.order < activeStep ? "done" : s.order === activeStep ? "active" : "next";
      L.marker([s.lat, s.lng], {
        icon: stepIcon(s.order, state, pop ? 700 + i * 130 : null),
        keyboard: false,
        interactive: false,
      }).addTo(g);
    });
    if (steps.length) popped.current = true;
    pins.forEach((p, i) => {
      L.marker([p.lat, p.lng], { icon: liveIcon(i >= shownPins.current), keyboard: false, interactive: false }).addTo(g);
    });
    shownPins.current = pins.length;
  }, [steps, pins, activeStep]);

  // One marker for the person, moved rather than redrawn so it glides between fixes.
  useEffect(() => {
    const m = map.current;
    if (!m) return;
    if (!position) {
      me.current?.remove();
      me.current = null;
      return;
    }
    if (me.current) me.current.setLatLng(position);
    else me.current = L.marker(position, { icon: meIcon(), keyboard: false, interactive: false, zIndexOffset: 1000 }).addTo(m);
    if (follow) m.setView([position.lat, position.lng], Math.max(m.getZoom(), 17), { animate: true });
    else if (!fitted.current) {
      m.setView([position.lat, position.lng], 17);
      fitted.current = true;
    }
  }, [position, follow]);

  return <div className="map" ref={el} role="img" aria-label={label} />;
}
