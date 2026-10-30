import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export interface Detection {
  label: "car" | "motorcycle" | "bus" | "truck";
  confidence: number;
  box: [number, number, number, number]; // x, y, w, h normalized 0..1
}

const Input = z.object({
  image: z.string().regex(/^data:image\/(jpeg|png|webp);base64,/).max(16_000_000),
  lanes: z.number().int().min(1).max(12),
});
const VisionResult = z.object({
  model: z.string(),
  lanes: z.number().int().min(1).max(12),
  density: z.enum(["low", "moderate", "high"]),
  frame_width: z.number().int().positive(),
  frame_height: z.number().int().positive(),
  detections: z.array(z.object({
    label: z.enum(["car", "motorcycle", "bus", "truck"]),
    confidence: z.number().min(0).max(1),
    box: z.tuple([z.number(), z.number(), z.number(), z.number()]),
  })),
});

export const detectVehicles = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((d: unknown) => Input.parse(d))
  .handler(async ({ data }): Promise<{
    ok: true;
    detections: Detection[];
    model: string;
    lanes: number;
    density: "low" | "moderate" | "high";
    frameWidth: number;
    frameHeight: number;
  } | { ok: false; error: string; status: number }> => {
    const serviceUrl = process.env["VISION_SERVICE_URL"];
    const serviceToken = process.env["VISION_API_TOKEN"];
    if (!serviceUrl || !serviceToken) {
      return { ok: false, error: "YOLO/OpenCV vision service is not configured", status: 503 };
    }

    try {
      const match = /^data:(image\/(?:jpeg|png|webp));base64,(.+)$/.exec(data.image);
      if (!match) return { ok: false, error: "Unsupported image data", status: 415 };
      const binary = atob(match[2]!);
      const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
      const form = new FormData();
      form.set("file", new Blob([bytes], { type: match[1]! }), "camera-frame.jpg");
      form.set("lanes", String(data.lanes));
      const endpoint = new URL("/detect", serviceUrl);
      const response = await fetch(endpoint, {
        method: "POST",
        headers: { Authorization: `Bearer ${serviceToken}` },
        body: form,
        signal: AbortSignal.timeout(60_000),
      });
      const body: unknown = await response.json().catch(() => null);
      if (!response.ok) {
        const message = typeof body === "object" && body !== null && "detail" in body && typeof body.detail === "string"
          ? body.detail
          : `Vision service returned HTTP ${response.status}`;
        return { ok: false, error: message, status: response.status };
      }
      const parsed = VisionResult.parse(body);
      if (parsed.lanes !== data.lanes) return { ok: false, error: "Vision service returned an unexpected lane count", status: 502 };
      const detections = parsed.detections.filter((d) => {
        const [x, y, w, h] = d.box;
        return [x, y, w, h].every(Number.isFinite) && x >= 0 && y >= 0 && w > 0 && h > 0 && x + w <= 1.01 && y + h <= 1.01;
      });
      return {
        ok: true,
        detections,
        model: parsed.model,
        lanes: parsed.lanes,
        density: parsed.density,
        frameWidth: parsed.frame_width,
        frameHeight: parsed.frame_height,
      };
    } catch (e) {
      const err = e as { name?: string; message?: string };
      const status = err.name === "TimeoutError" ? 504 : 502;
      const msg = err.name === "TimeoutError" ? "YOLO inference timed out" : err.message ?? "YOLO/OpenCV detection failed";
      console.error("detectVehicles", e);
      return { ok: false, error: msg, status };
    }
  });
