import type { Answer, Intent, Lang, Route, Spoken, TrailPoint } from "../../shared/schema";

export type ApiFailure = "key" | "offline" | "failed";

export class ApiError extends Error {
  kind: ApiFailure;
  constructor(kind: ApiFailure) {
    super(kind);
    this.kind = kind;
  }
}

async function post<T>(path: string, body: unknown): Promise<T> {
  let res: Response;
  try {
    res = await fetch(path, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  } catch {
    throw new ApiError("offline");
  }
  if (res.ok) return res.json() as Promise<T>;
  const err = await res.json().catch(() => ({}));
  throw new ApiError(err.error === "key_not_set" ? "key" : "failed");
}

export const api = {
  route: (body: { audio: string; mimeType: string; trail: TrailPoint[]; language: Lang }) =>
    post<{ route: Route; unclear: string[] }>("/api/route", body),
  revise: (body: { route: Route; audio: string; mimeType: string }) =>
    post<{ route: Route; confirmation: string; understood: boolean }>("/api/revise", body),
  translate: (body: { route: Route; language: Lang }) => post<Spoken>("/api/translate", body),
  ask: (body: { route: Route; language: Lang; step: number; audio: string; mimeType: string }) => post<Answer>("/api/ask", body),
  intent: (body: { audio: string; mimeType: string; hasSaved: boolean }) => post<Intent>("/api/intent", body),
  health: async (): Promise<{ keySet: boolean; model: string } | null> => {
    try {
      const res = await fetch("/api/health");
      return res.ok ? await res.json() : null;
    } catch {
      return null;
    }
  },
};

export const failureText: Record<ApiFailure, string> = {
  key: "The Gemini key isn't set on this server, so Pata can't read speech here. Add GEMINI_API_KEY to .env and restart.",
  offline: "No signal right now.",
  failed: "Pata couldn't understand that recording. Try again in a quieter spot.",
};
