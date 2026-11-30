const list = (v: string | undefined, fallback: string) =>
  (v?.trim() || fallback)
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);

// Read per request, so a key added to the host's env applies without a rebuild.
// Each tier is tried in order: when a model is overloaded or slow, the next one answers.
export function config() {
  return {
    apiKey: process.env.GEMINI_API_KEY?.trim() || "",
    models: {
      quality: list(process.env.GEMINI_MODELS, "gemini-3.5-flash,gemini-3.1-flash-lite,gemini-3.5-flash-lite"),
      fast: list(process.env.GEMINI_FAST_MODELS, "gemini-3.1-flash-lite,gemini-3.5-flash-lite,gemini-3.5-flash"),
    },
    timeoutMs: Number(process.env.GEMINI_TIMEOUT_MS) || 20000,
  };
}

export type Tier = keyof ReturnType<typeof config>["models"];
