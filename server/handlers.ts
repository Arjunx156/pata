import { type Part, ThinkingLevel } from "@google/genai";
import type { z } from "zod";
import { positionAt, simplify, trailDistance } from "../shared/geo.js";
import {
  Answer,
  AskRequest,
  ExtractedRoute,
  Intent,
  IntentRequest,
  ReviseRequest,
  Revision,
  type Route,
  RouteRequest,
  Spoken,
  TranslateRequest,
} from "../shared/schema.js";
import { config } from "./config.js";
import { generate, KeyMissing } from "./gemini.js";
import { ASK, EXTRACT, INTENT, langName, REVISE, TRANSLATE } from "./prompts.js";

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

const audioPart = (data: string, mimeType: string): Part => ({
  inlineData: { data, mimeType: mimeType.split(";")[0] },
});

// The household's own words, which are all a follower's answer may draw on.
const householdWords = (route: Route) =>
  JSON.stringify({
    steps: route.steps.map(({ order, landmark, instruction_en, source_text }) => ({
      order,
      landmark,
      instruction_en,
      source_text,
    })),
    last_metres: route.last_metres,
  });

function wrap<T>(schema: z.ZodType<T>, run: (body: T) => Promise<unknown>) {
  return async (req: Request): Promise<Response> => {
    if (req.method !== "POST") return json({ error: "method_not_allowed" }, 405);
    const parsed = schema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) return json({ error: "bad_request", detail: parsed.error.message }, 400);
    try {
      return json(await run(parsed.data));
    } catch (err) {
      if (err instanceof KeyMissing) return json({ error: "key_not_set" }, 503);
      console.error("[api]", err);
      return json({ error: "model_failed" }, 502);
    }
  };
}

export const handleRoute = wrap(RouteRequest, async ({ audio, mimeType, trail, language }) => {
  const sorted = [...trail].sort((a, b) => a.t - b.t);
  const extracted = await generate({
    label: "route",
    tier: "quality",
    system: EXTRACT,
    thinking: ThinkingLevel.LOW,
    schema: ExtractedRoute,
    parts: [audioPart(audio, mimeType), { text: `The recorder chose ${langName(language)} before starting.` }],
  });

  const start = sorted[0] ?? null;
  const end = sorted[sorted.length - 1] ?? null;
  let prevT = 0;
  const steps = extracted.steps.map((s, i) => {
    const pos = s.turn === "start" ? start : s.turn === "arrive" ? end : positionAt(sorted, s.said_at_s);
    const distance_m = sorted.length > 1 && i > 0 ? Math.round(trailDistance(sorted, prevT, s.said_at_s)) : null;
    prevT = s.said_at_s;
    return {
      ...s,
      order: i + 1,
      lat: pos ? +pos.lat.toFixed(5) : null,
      lng: pos ? +pos.lng.toFixed(5) : null,
      distance_m,
    };
  });

  const route: Route = {
    v: 1,
    language: extracted.language,
    created_at: new Date().toISOString(),
    gate: end ? { lat: +end.lat.toFixed(5), lng: +end.lng.toFixed(5) } : null,
    steps,
    last_metres: extracted.last_metres,
    trail: simplify(sorted),
  };
  return { route, unclear: extracted.unclear };
});

export const handleRevise = wrap(ReviseRequest, async ({ route, audio, mimeType }) => {
  const current = route.steps.map(({ order, landmark, turn, instruction, instruction_en, source_text }) => ({
    order,
    landmark,
    turn,
    instruction,
    instruction_en,
    source_text,
  }));
  const rev = await generate({
    label: "revise",
    tier: "quality",
    system: REVISE,
    schema: Revision,
    parts: [
      {
        text: `Current directions, in ${langName(route.language)}:\n${JSON.stringify({ steps: current, last_metres: route.last_metres })}`,
      },
      audioPart(audio, mimeType),
    ],
  });
  if (!rev.understood) return { understood: false, confirmation: rev.confirmation, route };

  const byOrder = new Map(rev.steps.map((s) => [s.order, s]));
  const steps = route.steps
    .filter((s) => byOrder.has(s.order))
    .map((s) => {
      const { order: _, ...edit } = byOrder.get(s.order) ?? {};
      return { ...s, ...edit };
    })
    .map((s, i) => ({ ...s, order: i + 1 }));
  if (steps.length === 0) return { understood: false, confirmation: rev.confirmation, route };
  return { understood: true, confirmation: rev.confirmation, route: { ...route, steps, last_metres: rev.last_metres } };
});

export const handleTranslate = wrap(TranslateRequest, async ({ route, language }) =>
  generate({
    label: "translate",
    tier: "fast",
    system: TRANSLATE(langName(language)),
    schema: Spoken,
    parts: [{ text: householdWords(route) }],
  }),
);

export const handleAsk = wrap(AskRequest, async ({ route, language, step, audio, mimeType }) =>
  generate({
    label: "ask",
    tier: "fast",
    system: ASK(langName(language)),
    schema: Answer,
    parts: [
      { text: `The rider is on step ${step}. The household's own words:\n${householdWords(route)}` },
      audioPart(audio, mimeType),
    ],
  }),
);

export const handleIntent = wrap(IntentRequest, async ({ audio, mimeType, hasSaved }) =>
  generate({
    label: "intent",
    tier: "fast",
    system: INTENT,
    schema: Intent,
    parts: [
      { text: hasSaved ? "This phone has a saved route." : "This phone has no saved route yet." },
      audioPart(audio, mimeType),
    ],
  }),
);

export async function handleHealth(): Promise<Response> {
  const { apiKey, models } = config();
  return json({ keySet: Boolean(apiKey), models });
}
