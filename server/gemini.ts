import { ApiError, GoogleGenAI, type Part, ThinkingLevel } from "@google/genai";
import { z } from "zod";
import { config } from "./config.js";

export class KeyMissing extends Error {}

// Zod adds $schema and ±2^53 bounds on every int; Gemini's decoder only needs the shape.
function jsonSchema(schema: z.ZodType) {
  const { $schema: _, ...rest } = z.toJSONSchema(schema) as Record<string, unknown>;
  return JSON.parse(JSON.stringify(rest), (key, value) =>
    (key === "minimum" || key === "maximum") && Math.abs(value) > 1e15 ? undefined : value,
  );
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

function retryable(err: unknown) {
  return err instanceof ApiError && (err.status === 429 || err.status >= 500);
}

// One structured call: JSON out, validated, one repair retry, backoff on 429/5xx.
export async function generate<T>(opts: {
  label: string;
  system: string;
  parts: Part[];
  schema: z.ZodType<T>;
  // Riders wait on these calls, so thinking stays minimal unless the task needs it.
  thinking?: ThinkingLevel;
}): Promise<T> {
  const { apiKey, model, timeoutMs } = config();
  if (!apiKey) throw new KeyMissing("GEMINI_API_KEY is not set");
  const ai = new GoogleGenAI({ apiKey });
  let parts = opts.parts;
  let repaired = false;

  for (let attempt = 0; attempt < 3; attempt++) {
    const started = Date.now();
    try {
      const res = await ai.models.generateContent({
        model,
        contents: [{ role: "user", parts }],
        config: {
          systemInstruction: opts.system,
          responseMimeType: "application/json",
          responseJsonSchema: jsonSchema(opts.schema),
          temperature: 0.2,
          thinkingConfig: { thinkingLevel: opts.thinking ?? ThinkingLevel.MINIMAL },
          httpOptions: { timeout: timeoutMs },
        },
      });
      const usage = res.usageMetadata;
      console.log(
        `[gemini] ${opts.label} model=${model} in=${usage?.promptTokenCount ?? "?"} out=${usage?.candidatesTokenCount ?? "?"} ms=${Date.now() - started}`,
      );
      const parsed = opts.schema.safeParse(JSON.parse(res.text ?? "null"));
      if (parsed.success) return parsed.data;
      if (repaired) throw new Error(`invalid model output: ${parsed.error.message}`);
      repaired = true;
      parts = [
        ...opts.parts,
        { text: `Your last answer failed validation: ${parsed.error.message}. Answer again, matching the schema exactly.` },
      ];
    } catch (err) {
      if (!retryable(err) || attempt === 2) throw err;
      console.warn(`[gemini] ${opts.label} retry after ${(err as ApiError).status}`);
      await sleep(800 * 2 ** attempt);
    }
  }
  throw new Error("unreachable");
}
