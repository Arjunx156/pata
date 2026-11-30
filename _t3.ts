import { GoogleGenAI, ThinkingLevel } from "@google/genai";
import { REVISE } from "./server/prompts.ts";

const req: any = await Bun.file(process.argv[2]).json();
const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY! });
const steps = req.route.steps.map(({ order, landmark, turn, instruction }: any) => ({ order, landmark, turn, instruction }));
for (const variant of ["json-maxtok"]) {
  const t = Date.now();
  try {
    const res = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: [
        {
          role: "user",
          parts: [
            { text: `Current directions:\n${JSON.stringify({ steps, last_metres: req.route.last_metres })}` },
            { inlineData: { data: req.audio, mimeType: req.mimeType.split(";")[0] } },
          ],
        },
      ],
      config: {
        systemInstruction: REVISE,
        thinkingConfig: { thinkingLevel: ThinkingLevel.MINIMAL },
        maxOutputTokens: 800,
        httpOptions: { timeout: 45000 },
        ...(variant === "json-maxtok" ? { responseMimeType: "application/json" } : {}),
      },
    });
    console.log(
      variant,
      Date.now() - t,
      "ms",
      res.candidates?.[0]?.finishReason,
      (res.text ?? "").slice(0, 400).replace(/\n/g, " "),
    );
  } catch (e: any) {
    console.log(variant, "ERR", Date.now() - t, e?.status, String(e?.message).slice(0, 150));
  }
}
