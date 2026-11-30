// The Docker entry point: serves the built app and the same handlers Vercel runs from /api.
import { join, normalize } from "node:path";
import { handleAsk, handleHealth, handleIntent, handleRevise, handleRoute, handleTranslate } from "./handlers.js";

const DIST = join(import.meta.dir, "..", "dist");
const port = Number(process.env.PORT) || 8080;

const api: Record<string, (req: Request) => Promise<Response>> = {
  "/api/route": handleRoute,
  "/api/revise": handleRevise,
  "/api/translate": handleTranslate,
  "/api/ask": handleAsk,
  "/api/intent": handleIntent,
  "/api/health": handleHealth,
};

Bun.serve({
  port,
  maxRequestBodySize: 20 * 1024 * 1024,
  async fetch(req) {
    const { pathname } = new URL(req.url);
    const handler = api[pathname];
    if (handler) return handler(req);

    const path = normalize(join(DIST, pathname));
    if (path.startsWith(DIST)) {
      const file = Bun.file(path);
      if (pathname !== "/" && (await file.exists())) return new Response(file);
    }
    return new Response(Bun.file(join(DIST, "index.html")));
  },
});

console.log(`Pata on http://localhost:${port}`);
