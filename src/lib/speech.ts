import type { Lang } from "../../shared/schema";
import { langInfo } from "./langs";

let voices: SpeechSynthesisVoice[] = [];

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
    u.rate = 0.95;
    u.onend = () => resolve();
    u.onerror = () => resolve();
    speechSynthesis.speak(u);
  });
}

export async function speakAll(lines: string[], lang: Lang, isCancelled: () => boolean) {
  for (const line of lines) {
    if (isCancelled()) return;
    await speak(line, lang);
  }
}
