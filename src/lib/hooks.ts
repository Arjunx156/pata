import { useEffect, useState, useSyncExternalStore } from "react";
import { setSlowVoice, speechState } from "./speech";

type Geo = { position: { lat: number; lng: number } | null; accuracy: number | null; error: string };

// Live GPS while active. Errors are worded for the person holding the phone.
export function useGeo(active: boolean): Geo {
  const [geo, setGeo] = useState<Geo>({ position: null, accuracy: null, error: "" });

  useEffect(() => {
    if (!active) return;
    if (!("geolocation" in navigator)) {
      setGeo((g) => ({
        ...g,
        error: "This browser can't share location. Pata will keep your words, but steps won't play by themselves.",
      }));
      return;
    }
    const id = navigator.geolocation.watchPosition(
      (p) => setGeo({ position: { lat: p.coords.latitude, lng: p.coords.longitude }, accuracy: p.coords.accuracy, error: "" }),
      (e) =>
        setGeo((g) => ({
          ...g,
          error:
            e.code === e.PERMISSION_DENIED
              ? "Location is off for this site. Allow it in your browser's site settings so Pata can pin each landmark."
              : "Can't get a GPS fix yet. Step outside or near a window.",
        })),
      { enableHighAccuracy: true, maximumAge: 1000, timeout: 20000 },
    );
    return () => navigator.geolocation.clearWatch(id);
  }, [active]);

  return geo;
}

// Keep the screen on while recording or following.
export function useWakeLock(active: boolean) {
  useEffect(() => {
    if (!active || !("wakeLock" in navigator)) return;
    let lock: WakeLockSentinel | null = null;
    let released = false;
    navigator.wakeLock
      .request("screen")
      .then((l) => {
        if (released) void l.release();
        else lock = l;
      })
      .catch(() => {});
    return () => {
      released = true;
      void lock?.release();
    };
  }, [active]);
}

export function useSpeaking() {
  return useSyncExternalStore(speechState.subscribe, speechState.speaking);
}

export function useSlowVoice() {
  const slow = useSyncExternalStore(speechState.subscribe, speechState.slow);
  return [slow, setSlowVoice] as const;
}

export const reducedMotion = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

// A short buzz at each turn, for riders who keep the phone in a pocket.
export function buzz(pattern: number | number[]) {
  if ("vibrate" in navigator) navigator.vibrate(pattern);
}
