// Read per request, so a key added to the host's env applies without a rebuild.
export function config() {
  return {
    apiKey: process.env.GEMINI_API_KEY?.trim() || "",
    model: process.env.GEMINI_MODEL?.trim() || "gemini-3.5-flash",
    timeoutMs: Number(process.env.GEMINI_TIMEOUT_MS) || 60000,
  };
}
