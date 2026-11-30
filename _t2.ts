import { z } from "zod";
import { generate } from "./server/gemini.ts";
import { REVISE } from "./server/prompts.ts";
import { LastMetres } from "./shared/schema.ts";

const req: any = await Bun.file(process.argv[2]).json();
const steps = req.route.steps.map(({ order, landmark, turn, instruction }: any) => ({ order, landmark, turn, instruction }));
const parts: any = [
  { text: `Current directions:\n${JSON.stringify({ steps, last_metres: req.route.last_metres })}` },
  { inlineData: { data: req.audio, mimeType: "audio/webm" } },
];
const Small = z.object({
  understood: z.boolean(),
  changes: z.array(z.object({ order: z.number().int(), landmark: z.string(), instruction: z.string() })),
  last_metres: LastMetres,
  confirmation: z.string(),
});
const t = Date.now();
try {
  const out = await generate({ label: "small", system: REVISE, parts, schema: Small });
  console.log(Date.now() - t, "ms", JSON.stringify(out));
} catch (e: any) {
  console.log("ERR", Date.now() - t, e?.name, e?.status, String(e?.message).slice(0, 200));
}
