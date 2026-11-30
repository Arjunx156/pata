import { z } from "zod";

export const LANGS = ["ml", "hi", "ta", "kn", "en"] as const;
export const Lang = z.enum(LANGS);
export type Lang = z.infer<typeof Lang>;

export const Turn = z.enum(["start", "left", "right", "straight", "u-turn", "arrive"]);
export type Turn = z.infer<typeof Turn>;

// One GPS fix, t in seconds since the recording started.
export const TrailPoint = z.object({
  t: z.number(),
  lat: z.number(),
  lng: z.number(),
});
export type TrailPoint = z.infer<typeof TrailPoint>;

export const LastMetres = z.object({
  gate: z.string().describe("Gate or door description, e.g. 'blue gate'. Empty if not said."),
  floor: z.string().describe("Floor or flat, e.g. 'second floor'. Empty if not said."),
  bell: z.string().describe("Which bell, or what to do instead of ringing. Empty if not said."),
  notes: z.string().describe("Anything else for the last few metres: dog, parking, 'don't ring'. Empty if nothing."),
});
export type LastMetres = z.infer<typeof LastMetres>;

export const Step = z.object({
  order: z.number().int(),
  landmark: z.string(),
  turn: Turn,
  instruction: z.string(),
  instruction_en: z.string(),
  source_text: z.string(),
  said_at_s: z.number(),
  lat: z.number().nullable(),
  lng: z.number().nullable(),
  distance_m: z.number().nullable(),
});
export type Step = z.infer<typeof Step>;

export const Route = z.object({
  v: z.literal(1),
  language: Lang,
  created_at: z.string(),
  gate: z.object({ lat: z.number(), lng: z.number() }).nullable(),
  steps: z.array(Step).min(1),
  last_metres: LastMetres,
  trail: z.array(TrailPoint),
  sample: z.boolean().optional(),
});
export type Route = z.infer<typeof Route>;

// What the model returns when it reads a recording. Coordinates are added in code.
export const ExtractedRoute = z.object({
  language: Lang.describe("Main language the speaker used."),
  steps: z
    .array(
      z.object({
        landmark: z.string().describe("The landmark exactly as named, in the speaker's words and script."),
        turn: Turn,
        instruction: z.string().describe("One short spoken instruction in the speaker's language."),
        instruction_en: z.string().describe("The same instruction in plain English."),
        source_text: z.string().describe("Verbatim words the speaker said for this step."),
        said_at_s: z.number().describe("Seconds from the start of the audio when this landmark was said."),
      }),
    )
    .min(1),
  last_metres: LastMetres,
  unclear: z.array(z.string()).describe("Parts of the recording that could not be understood, in English. Empty if all clear."),
});
export type ExtractedRoute = z.infer<typeof ExtractedRoute>;

export const Revision = z.object({
  understood: z.boolean().describe("False if the request was not a clear correction."),
  steps: ExtractedRoute.shape.steps.element
    .omit({ said_at_s: true })
    .extend({ order: z.number().int().describe("Order of the existing step this replaces.") })
    .array(),
  last_metres: LastMetres,
  confirmation: z
    .string()
    .describe("Short read-back of what changed, in the recorder's language, ending with a question asking if it is correct."),
});
export type Revision = z.infer<typeof Revision>;

export const Spoken = z.object({
  steps: z.array(z.object({ order: z.number().int(), say: z.string() })),
  last_metres_say: z.string().describe("Gate, floor, bell and notes as one short spoken sentence."),
  gate: z.string(),
  floor: z.string(),
  bell: z.string(),
});
export type Spoken = z.infer<typeof Spoken>;

export const Answer = z.object({
  intent: z.enum(["repeat", "next", "previous", "question", "unclear"]),
  answer: z.string().describe("Short spoken reply in the follower's language. Empty for repeat, next and previous."),
  found: z.boolean().describe("True only if the answer comes from the household's own words."),
});
export type Answer = z.infer<typeof Answer>;

// The voice front door: what someone wants, and the language they asked in.
export const Intent = z.object({
  action: z.enum(["record", "follow", "open_mine", "explain", "unclear"]),
  language: Lang.describe("The language the person spoke. For code-mixed speech, the Indian language in it."),
  reply: z.string().describe("One or two short spoken sentences in that language and its script."),
});
export type Intent = z.infer<typeof Intent>;

export const IntentRequest = z.object({
  audio: z.string().min(1),
  mimeType: z.string(),
  hasSaved: z.boolean(),
});

export const RouteRequest = z.object({
  audio: z.string().min(1),
  mimeType: z.string(),
  trail: z.array(TrailPoint),
  language: Lang,
});

export const ReviseRequest = z.object({
  route: Route,
  audio: z.string().min(1),
  mimeType: z.string(),
});

export const TranslateRequest = z.object({ route: Route, language: Lang });

export const AskRequest = z.object({
  route: Route,
  language: Lang,
  step: z.number().int(),
  audio: z.string().min(1),
  mimeType: z.string(),
});
