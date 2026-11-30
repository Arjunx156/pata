import { handleRevise } from "./server/handlers.ts";

const body = await Bun.file(process.argv[2]).text();
const t = Date.now();
const res = await handleRevise(new Request("http://x/api/revise", { method: "POST", body }));
const j: any = await res.json();
console.log(
  res.status,
  Date.now() - t,
  "ms",
  JSON.stringify({ u: j.understood, c: j.confirmation, gate: j.route?.last_metres?.gate }),
);
