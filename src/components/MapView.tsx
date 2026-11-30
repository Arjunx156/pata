import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { useEffect, useRef } from "react";
import type { Step, TrailPoint } from "../../shared/schema";

type LatLng = { lat: number; lng: number };

type Props = {
  trail: TrailPoint[];
  steps?: Step[];
  pins?: LatLng[];
  position?: LatLng | null;
  activeStep?: number;
  follow?: boolean;
  label: string;
};

const stepIcon = (n: number, state: "done" | "active" | "next") =>
  L.divIcon({ className: `pin pin-${state}`, html: `<span>${n}</span>`, iconSize: [28, 28], iconAnchor: [14, 14] });

export function MapView({ trail, steps = [], pins = [], position, activeStep, follow, label }: Props) {
  const el = useRef<HTMLDivElement>(null);
  const map = useRef<L.Map | null>(null);
  const layer = useRef<L.LayerGroup | null>(null);
  const fitted = useRef(false);

  useEffect(() => {
    if (!el.current || map.current) return;
    map.current = L.map(el.current, { zoomControl: false, attributionControl: true }).setView([10.0, 76.3], 15);
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 19,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
    }).addTo(map.current);
    layer.current = L.layerGroup().addTo(map.current);
    return () => {
      map.current?.remove();
      map.current = null;
      fitted.current = false;
    };
  }, []);

  useEffect(() => {
    const m = map.current;
    const g = layer.current;
    if (!m || !g) return;
    g.clearLayers();
    const line = trail.map((p) => [p.lat, p.lng] as [number, number]);
    if (line.length > 1) L.polyline(line, { color: "#0a4da2", weight: 6, opacity: 0.85 }).addTo(g);
    for (const p of pins)
      L.circleMarker([p.lat, p.lng], { radius: 7, color: "#fff", weight: 2, fillColor: "#0a4da2", fillOpacity: 1 }).addTo(g);
    for (const s of steps) {
      if (s.lat === null || s.lng === null) continue;
      const state =
        activeStep === undefined ? "next" : s.order < activeStep ? "done" : s.order === activeStep ? "active" : "next";
      L.marker([s.lat, s.lng], { icon: stepIcon(s.order, state), keyboard: false }).addTo(g);
    }
    if (position) {
      L.circleMarker([position.lat, position.lng], {
        radius: 9,
        color: "#fff",
        weight: 3,
        fillColor: "#111418",
        fillOpacity: 1,
      }).addTo(g);
    }

    if (follow && position) {
      m.setView([position.lat, position.lng], Math.max(m.getZoom(), 17), { animate: true });
    } else if (!fitted.current && line.length > 1) {
      m.fitBounds(L.latLngBounds(line), { padding: [28, 28] });
      fitted.current = true;
    } else if (!fitted.current && position) {
      m.setView([position.lat, position.lng], 17);
      fitted.current = true;
    }
  }, [trail, steps, pins, position, activeStep, follow]);

  return <div className="map" ref={el} role="img" aria-label={label} />;
}
