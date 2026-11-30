import { ApiError, GoogleGenAI, type Part, ThinkingLevel } from "@google/genai";
import { z } from "zod";
import { config, type Tier } from "./config.js";

export class KeyMissing extends Error {}

// Zod adds $schema and ±2^53 bounds on every int; Gemini's decoder only needs the shape.
function jsonSchema(schema: z.ZodType) {
  const { $schema: _, ...rest } = z.toJSONSchema(schema) as Record<string, unknown>;
  return JSON.parse(JSON.stringify(rest), (key, value) =>
    (key === "minimum" || key === "maximum") && Math.abs(value) > 1e15 ? undefined : value,
  );
}

// Overloaded, rate-limited or too slow: worth trying the next model.
function transient(err: unknown) {
  if (err instanceof ApiError) return err.status === 429 || err.status >= 500;
  return err instanceof Error && (err.name === "AbortError" || /abort|timeout|fetch failed/i.test(err.message));
}

// One structured call: JSON out, validated, one repair retry, falling through the model tier.
export async function generate<T>(opts: {
  label: string;
  system: string;
  parts: Part[];
  schema: z.ZodType<T>;
  tier: Tier;
  thinking?: ThinkingLevel;
}): Promise<T> {
  const { apiKey, models, timeoutMs } = config();
  if (!apiKey) throw new KeyMissing("GEMINI_API_KEY is not set");
  const ai = new GoogleGenAI({ apiKey });
  const chain = models[opts.tier];
  let parts = opts.parts;
  let repaired = false;
  let lastErr: unknown;

  for (let i = 0; i < chain.length; i++) {
    const model = chain[i];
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
      i--; // same model, with the validation error attached
      parts = [
        ...opts.parts,
        { text: `Your last answer failed validation: ${parsed.error.message}. Answer again, matching the schema exactly.` },
      ];
    } catch (err) {
      lastErr = err;
      if (!transient(err)) throw err;
      const why = err instanceof ApiError ? err.status : "timeout";
      console.warn(`[gemini] ${opts.label} model=${model} failed (${why}) after ${Date.now() - started} ms`);
    }
  }
  throw lastErr;
}
