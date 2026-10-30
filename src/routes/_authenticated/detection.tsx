import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { ScanEye, Upload } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/app-shell";
import { Panel, Empty, Stat } from "@/components/kit";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { detectVehicles, type Detection } from "@/lib/detection.functions";

export const Route = createFileRoute("/_authenticated/detection")({
  head: () => ({
    meta: [
      { title: "AI Vehicle Detection – Smart Traffic Signal Optimizer" },
      { name: "description", content: "Upload intersection camera images to detect and count vehicles per lane." },
      { property: "og:title", content: "AI Vehicle Detection – Smart Traffic Signal Optimizer" },
      { property: "og:description", content: "Detect, locate and count vehicles by lane from camera images." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: DetectionPage,
});

const LABELS = ["car", "motorcycle", "bus", "truck"] as const;

/** Lanes are equal vertical strips of the frame; a vehicle belongs to the lane containing its box centre. */
export function laneOf(d: Detection, lanes: number) {
  const cx = d.box[0] + d.box[2] / 2;
  return Math.min(lanes - 1, Math.max(0, Math.floor(cx * lanes)));
}

async function toDataUrl(file: File): Promise<string> {
  const img = await createImageBitmap(file);
  const scale = Math.min(1, 1600 / Math.max(img.width, img.height));
  const c = document.createElement("canvas");
  c.width = Math.round(img.width * scale);
  c.height = Math.round(img.height * scale);
  c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
  return c.toDataURL("image/jpeg", 0.85);
}

function DetectionPage() {
  const detect = useServerFn(detectVehicles);
  const [image, setImage] = useState<string | null>(null);
  const [dets, setDets] = useState<Detection[] | null>(null);
  const [lanes, setLanes] = useState(3);
  const [busy, setBusy] = useState(false);
  const { user } = useAuth();

  const onFile = async (f?: File) => {
    if (!f) return;
    if (!f.type.startsWith("image/")) { toast.error("Please choose an image file"); return; }
    setDets(null);
    setImage(await toDataUrl(f));
  };

  const run = async () => {
    if (!image) return;
    setBusy(true);
    try {
      const r = await detect({ data: { image } });
      if (r.ok) {
        setDets(r.detections);
        if (user) await saveResult(user.id, image, lanes, r.detections);
      }
      else toast.error(r.error);
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const counts = Array.from({ length: lanes }, (_, l) => (dets ?? []).filter((d) => laneOf(d, lanes) === l));

  return (
    <>
      <PageHeader title="AI Vehicle Detection" description="Upload a camera frame; AI finds, marks and counts vehicles by lane." />
      <div className="grid gap-6 xl:grid-cols-[1fr_340px]">
        <Panel title="Camera image">
          <div className="mb-3 flex flex-wrap items-end gap-3">
            <Button asChild variant="outline">
              <label className="cursor-pointer">
                <Upload className="h-4 w-4" />Upload image
                <input type="file" accept="image/*" className="hidden" onChange={(e) => onFile(e.target.files?.[0])} />
              </label>
            </Button>
            <div className="space-y-1">
              <Label className="text-xs">Lanes in view</Label>
              <Select value={String(lanes)} onValueChange={(v) => setLanes(Number(v))}>
                <SelectTrigger className="w-24"><SelectValue /></SelectTrigger>
                <SelectContent>{[1, 2, 3, 4, 5, 6].map((n) => <SelectItem key={n} value={String(n)}>{n}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <Button onClick={run} disabled={!image || busy}><ScanEye className="h-4 w-4" />{busy ? "Analysing…" : "Detect vehicles"}</Button>
          </div>
          {!image ? <Empty label="No image uploaded yet" /> : (
            <div className="relative overflow-hidden rounded-lg border">
              <img src={image} alt="Uploaded intersection camera frame" className="block w-full" />
              {Array.from({ length: lanes - 1 }, (_, k) => (
                <div key={k} className="absolute inset-y-0 border-l-2 border-dashed border-primary/60" style={{ left: `${((k + 1) / lanes) * 100}%` }} />
              ))}
              {dets?.map((d, idx) => (
                <div key={idx} className="absolute border-2 border-signal-amber" style={{ left: `${d.box[0] * 100}%`, top: `${d.box[1] * 100}%`, width: `${d.box[2] * 100}%`, height: `${d.box[3] * 100}%` }}>
                  <span className="absolute -top-5 left-0 whitespace-nowrap rounded bg-signal-amber px-1 text-[10px] font-semibold text-foreground">
                    {d.label} {Math.round(d.confidence * 100)}%
                  </span>
                </div>
              ))}
            </div>
          )}
        </Panel>
        <div className="space-y-4">
          <Stat label="Total vehicles" value={dets ? String(dets.length) : "—"} />
          <Panel title="Count by lane" subtitle="Lanes numbered left to right">
            {!dets ? <p className="text-sm text-muted-foreground">Run detection to see counts.</p> : (
              <div className="divide-y text-sm">
                {counts.map((c, l) => (
                  <div key={l} className="py-2">
                    <div className="flex justify-between font-semibold text-navy"><span>Lane {l + 1}</span><span className="num">{c.length}</span></div>
                    <p className="text-xs text-muted-foreground">
                      {LABELS.map((lb) => `${lb}: ${c.filter((d) => d.label === lb).length}`).join(" · ")}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </Panel>
        </div>
      </div>
    </>
  );
}

async function saveResult(uid: string, image: string, lanes: number, dets: Detection[]) {
  const blob = await (await fetch(image)).blob();
  const path = `${uid}/${Date.now()}.jpg`;
  const up = await supabase.storage.from("camera-uploads").upload(path, blob, { contentType: "image/jpeg" });
  if (up.error) { toast.error("Could not save photo: " + up.error.message); return; }
  const lane_counts = Array.from({ length: lanes }, (_, l) => dets.filter((d) => laneOf(d, lanes) === l).length);
  const { error } = await supabase.from("camera_detections").insert({ user_id: uid, image_path: path, lanes, total: dets.length, lane_counts, detections: dets as never });
  if (error) toast.error("Could not save result: " + error.message);
  else toast.success("Saved to camera dashboard");
}
