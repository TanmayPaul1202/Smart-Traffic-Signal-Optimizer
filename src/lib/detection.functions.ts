import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export interface Detection {
  label: "car" | "motorcycle" | "bus" | "truck";
  confidence: number;
  box: [number, number, number, number]; // x, y, w, h normalized 0..1
}

const Input = z.object({ image: z.string().startsWith("data:image/").max(8_000_000) });

const PROMPT = `You are a traffic camera vehicle detector. Detect every car, motorcycle (incl. scooters, auto-rickshaws count as car), bus and truck visible in the image.
Respond with JSON only, no prose, in this exact shape:
{"detections":[{"label":"car|motorcycle|bus|truck","confidence":0.0-1.0,"box":[x,y,w,h]}]}
box values are normalized 0..1 relative to image width/height, (x,y) = top-left corner. If no vehicles, return {"detections":[]}.`;

export const detectVehicles = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => Input.parse(d))
  .handler(async ({ data }): Promise<{ ok: true; detections: Detection[] } | { ok: false; error: string; status: number }> => {
    const apiKey = process.env["LOVABLE_API_KEY"];
    if (!apiKey) return { ok: false, error: "AI service not configured", status: 500 };
    const { createOpenAI } = await import("@ai-sdk/openai");
    const { streamText } = await import("ai");
    const provider = createOpenAI({
      baseURL: "https://ai.gateway.lovable.dev/v1",
      apiKey,
      headers: { "Lovable-API-Key": apiKey, "X-Lovable-AIG-SDK": "vercel-ai-sdk" },
    });
    try {
      const result = streamText({
        model: provider.responses("openai/gpt-6-astra"),
        messages: [
          {
            role: "user",
            content: [
              { type: "text", text: PROMPT },
              { type: "image", image: data.image },
            ],
          },
        ],
        providerOptions: {
          openai: {
            forceReasoning: true,
            reasoningEffort: "low",
            reasoningSummary: "auto",
            store: false,
            include: ["reasoning.encrypted_content"],
          },
        },
      });
      const text = await result.text;
      const match = text.match(/\{[\s\S]*\}/);
      if (!match) return { ok: false, error: "AI returned no detections", status: 502 };
      const parsed = JSON.parse(match[0]) as { detections?: Detection[] };
      const allowed = ["car", "motorcycle", "bus", "truck"];
      const detections = (parsed.detections ?? [])
        .filter((d) => allowed.includes(d.label) && Array.isArray(d.box) && d.box.length === 4)
        .map((d) => ({ ...d, confidence: Math.max(0, Math.min(1, Number(d.confidence) || 0)), box: d.box.map((v) => Math.max(0, Math.min(1, Number(v)))) as Detection["box"] }));
      return { ok: true, detections };
    } catch (e) {
      const err = e as { statusCode?: number; message?: string };
      const status = err.statusCode ?? 500;
      const msg = status === 429 ? "AI rate limit reached — try again shortly" : status === 402 ? "AI credits exhausted" : err.message ?? "AI detection failed";
      console.error("detectVehicles", e);
      return { ok: false, error: msg, status };
    }
  });
