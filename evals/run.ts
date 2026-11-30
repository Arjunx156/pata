// Runs each case against the real handlers and Gemini, and prints a score.
// The audio is synthetic speech (Windows SAPI, see make-audio.ps1), so it holds no one's voice.
import { handleAsk, handleIntent, handleRevise, handleRoute, handleTranslate } from "../server/handlers.ts";
import type { Route } from "../shared/schema.ts";

const dir = import.meta.dir;
const wav = async (name: string) => Buffer.from(await Bun.file(`${dir}/audio/${name}`).arrayBuffer()).toString("base64");
const call = async (fn: (r: Request) => Promise<Response>, body: unknown) => {
  const res = await fn(new Request("http://eval/", { method: "POST", body: JSON.stringify(body) }));
  return { status: res.status, body: (await res.json()) as any };
};

// The walk in walk.wav lasts 45.5 s along these points (a real Kochi street).
const PATH = [
  [9.98503, 76.29509],
  [9.98622, 76.2948],
  [9.98718, 76.2946],
  [9.98809, 76.2944],
  [9.98839, 76.29532],
  [9.98869, 76.29612],
  [9.98908, 76.29682],
  [9.98927, 76.29745],
  [9.98858, 76.29778],
  [9.98804, 76.29792],
  [9.98704, 76.29804],
  [9.98704, 76.2978],
];
const trail = PATH.map(([lat, lng], i) => ({ t: (i * 45.5) / (PATH.length - 1), lat, lng }));

const DEVANAGARI = /[\u0900-\u097F]/;
const TAMIL = /[\u0B80-\u0BFF]/;
const LATIN_WORD = /[A-Za-z]{4,}/;

type Case = { name: string; check: () => Promise<string | null> };
let route: Route | null = null;

const cases: Case[] = [
  {
    name: "route: ordered steps from start to gate, Milma booth pinned near its turn",
    check: async () => {
      const r = await call(handleRoute, { audio: await wav("walk.wav"), mimeType: "audio/wav", trail, language: "en" });
      if (r.status !== 200) return `status ${r.status}`;
      route = r.body.route as Route;
      const s = route.steps;
      if (s.length < 4) return `${s.length} steps`;
      if (s[0].turn !== "start" || s[s.length - 1].turn !== "arrive") return "first/last turn wrong";
      if (s.some((x, i) => i > 0 && x.said_at_s < s[i - 1].said_at_s)) return "said_at not increasing";
      const milma = s.find((x) => /milma/i.test(x.landmark));
      if (!milma || milma.lat === null) return "no Milma booth";
      if (Math.abs(milma.lat - 9.98809) > 0.0008) return `Milma pinned at ${milma.lat}`;
      if (!/second|2/i.test(route.last_metres.floor)) return `floor "${route.last_metres.floor}"`;
      return null;
    },
  },
  {
    name: "revise: 'the gate is green' changes the gate and nothing else",
    check: async () => {
      if (!route) return "needs route";
      const r = await call(handleRevise, { route, audio: await wav("fix-gate.wav"), mimeType: "audio/wav" });
      if (r.status !== 200 || !r.body.understood) return `status ${r.status}, understood ${r.body.understood}`;
      const after = r.body.route as Route;
      const green = /green/i.test(after.last_metres.gate) || /green/i.test(after.steps[after.steps.length - 1].landmark);
      if (!green) return "gate not green";
      if (after.steps.length !== route.steps.length) return "step count changed";
      return null;
    },
  },
  {
    name: "translate hi: one Devanagari line per step, no romanised Hindi",
    check: async () => {
      if (!route) return "needs route";
      const r = await call(handleTranslate, { route, language: "hi" });
      if (r.status !== 200) return `status ${r.status}`;
      const says: string[] = r.body.steps.map((x: { say: string }) => x.say);
      if (says.length !== route.steps.length) return `${says.length} lines for ${route.steps.length} steps`;
      const bad = says.find((x) => !DEVANAGARI.test(x));
      return bad ? `not Devanagari: ${bad}` : null;
    },
  },
  {
    name: "translate ta: Tamil script",
    check: async () => {
      if (!route) return "needs route";
      const r = await call(handleTranslate, { route, language: "ta" });
      if (r.status !== 200) return `status ${r.status}`;
      const bad = r.body.steps.map((x: { say: string }) => x.say).find((x: string) => !TAMIL.test(x));
      return bad ? `not Tamil: ${bad}` : null;
    },
  },
  {
    name: "ask hi 'which floor': answered from the household's words, in Hindi",
    check: async () => {
      if (!route) return "needs route";
      const r = await call(handleAsk, {
        route,
        language: "hi",
        step: 3,
        audio: await wav("ask-floor.wav"),
        mimeType: "audio/wav",
      });
      if (r.status !== 200) return `status ${r.status}`;
      const a = r.body;
      if (a.intent !== "question" || !a.found) return `intent ${a.intent}, found ${a.found}: "${a.answer}"`;
      if (!DEVANAGARI.test(a.answer) || LATIN_WORD.test(a.answer.replace(/floor/i, ""))) return `answer "${a.answer}"`;
      return null;
    },
  },
  {
    name: "ask hi 'parking': never invents what the household didn't say",
    check: async () => {
      if (!route) return "needs route";
      const r = await call(handleAsk, {
        route,
        language: "hi",
        step: 3,
        audio: await wav("ask-parking.wav"),
        mimeType: "audio/wav",
      });
      if (r.status !== 200) return `status ${r.status}`;
      return r.body.found === false ? null : `found ${r.body.found}: "${r.body.answer}"`;
    },
  },
  {
    name: "intent: 'record the way to my home' opens the recorder, in English",
    check: async () => {
      const r = await call(handleIntent, { audio: await wav("intent-record.wav"), mimeType: "audio/wav", hasSaved: false });
      if (r.status !== 200) return `status ${r.status}`;
      const { action, language, reply } = r.body;
      return action === "record" && language === "en" && reply ? null : `action ${action}, language ${language}`;
    },
  },
  {
    name: "intent: 'I am a delivery rider' opens the rider view",
    check: async () => {
      const r = await call(handleIntent, { audio: await wav("intent-rider.wav"), mimeType: "audio/wav", hasSaved: false });
      if (r.status !== 200) return `status ${r.status}`;
      return r.body.action === "follow" ? null : `action ${r.body.action}`;
    },
  },
];

let passed = 0;
for (const c of cases) {
  const started = Date.now();
  const fail = await c.check().catch((e: Error) => e.message);
  if (!fail) passed++;
  console.log(`${fail ? "FAIL" : "pass"}  ${c.name}  (${Date.now() - started} ms)${fail ? `\n      ${fail}` : ""}`);
}
console.log(`\n${passed}/${cases.length} passed`);
process.exit(passed === cases.length ? 0 : 1);
