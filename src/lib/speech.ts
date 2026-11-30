import type { Lang } from "../../shared/schema";
import { langInfo } from "./langs";

let voices: SpeechSynthesisVoice[] = [];

// Shared speech state, so any screen can show when Pata is talking and how fast.
const SLOW_KEY = "pata:slow";
let speakingNow = false;
let slow = readSlow();
const subscribers = new Set<() => void>();

function readSlow() {
  try {
    return localStorage.getItem(SLOW_KEY) === "1";
  } catch {
    return false;
  }
}

function emit() {
  for (const fn of subscribers) fn();
}

function setSpeaking(on: boolean) {
  if (speakingNow === on) return;
  speakingNow = on;
  emit();
}

export const speechState = {
  subscribe(fn: () => void) {
    subscribers.add(fn);
    return () => {
      subscribers.delete(fn);
    };
  },
  speaking: () => speakingNow,
  slow: () => slow,
};

// A slower voice helps elderly listeners and riders in traffic.
export function setSlowVoice(on: boolean) {
  slow = on;
  try {
    localStorage.setItem(SLOW_KEY, on ? "1" : "0");
  } catch {
    /* the choice still holds for this visit */
  }
  emit();
}

function loadVoices(): Promise<SpeechSynthesisVoice[]> {
  if (!("speechSynthesis" in window)) return Promise.resolve([]);
  voices = speechSynthesis.getVoices();
  if (voices.length) return Promise.resolve(voices);
  return new Promise((resolve) => {
    const done = () => {
      voices = speechSynthesis.getVoices();
      resolve(voices);
    };
    speechSynthesis.addEventListener("voiceschanged", done, { once: true });
    setTimeout(done, 1200);
  });
}

function voiceFor(lang: Lang) {
  const bcp = langInfo(lang).bcp.toLowerCase();
  const norm = (v: SpeechSynthesisVoice) => v.lang.replace("_", "-").toLowerCase();
  return voices.find((v) => norm(v) === bcp) ?? voices.find((v) => norm(v).startsWith(`${lang}-`)) ?? null;
}

export async function hasVoice(lang: Lang) {
  await loadVoices();
  return voiceFor(lang) !== null;
}

export function stopSpeaking() {
  if ("speechSynthesis" in window) speechSynthesis.cancel();
  setSpeaking(false);
}

// Speak one line and resolve when it ends, is cut off, or fails.
export async function speak(text: string, lang: Lang): Promise<void> {
  if (!("speechSynthesis" in window) || !text.trim()) return;
  await loadVoices();
  speechSynthesis.cancel();
  return new Promise((resolve) => {
    const u = new SpeechSynthesisUtterance(text);
    u.lang = langInfo(lang).bcp;
    const voice = voiceFor(lang);
    if (voice) u.voice = voice;
    u.rate = slow ? 0.78 : 0.95;
    const end = () => {
      setSpeaking(false);
      resolve();
    };
    u.onstart = () => setSpeaking(true);
    u.onend = end;
    u.onerror = end;
    speechSynthesis.speak(u);
  });
}

// Speak lines in turn; onLine reports which one is playing, so the screen can follow along.
export async function speakAll(lines: string[], lang: Lang, isCancelled: () => boolean, onLine?: (i: number) => void) {
  for (const [i, line] of lines.entries()) {
    if (isCancelled()) return;
    onLine?.(i);
    await speak(line, lang);
  }
}
