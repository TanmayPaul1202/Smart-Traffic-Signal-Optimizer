import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useCallback, useEffect, useRef, useState } from "react";
import { Activity, Camera, ScanEye, Square, Upload } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/app-shell";
import { Empty, Panel, Stat } from "@/components/kit";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { useSimulation } from "@/hooks/use-simulation";
import { detectVehicles, type Detection } from "@/lib/detection.functions";
import { DIRECTIONS, type Direction, type VehicleClass } from "@/lib/traffic/engine";

export const Route = createFileRoute("/_authenticated/detection")({
  head: () => ({
    meta: [
      { title: "AI Vehicle Detection – Smart Traffic Signal Optimizer" },
      { name: "description", content: "Analyze uploaded images, video, and webcam frames with YOLO and OpenCV." },
      { property: "og:title", content: "AI Vehicle Detection – Smart Traffic Signal Optimizer" },
      { property: "og:description", content: "YOLO/OpenCV vehicle classification, bounding boxes, lane counts, and estimated traffic density." },
    ],
  }),
  component: DetectionPage,
});

type Source = "image" | "video" | "webcam";
type Density = "low" | "moderate" | "high";
type DetectionSummary = {
  model: string;
  density: Density;
  frameWidth: number;
  frameHeight: number;
};

/** A lane is an equal-width frame strip; the camera operator selects the approach separately. */
export function laneOf(d: Detection, lanes: number) {
  const cx = d.box[0] + d.box[2] / 2;
  return Math.min(lanes - 1, Math.max(0, Math.floor(cx * lanes)));
}

async function toDataUrl(file: File): Promise<string> {
  const bitmap = await createImageBitmap(file);
  try {
    const scale = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Could not prepare the image for analysis");
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL("image/jpeg", 0.85);
  } finally {
    bitmap.close();
  }
}

const wait = (ms: number) => new Promise<void>((resolve) => window.setTimeout(resolve, ms));

function DetectionPage() {
  const detect = useServerFn(detectVehicles);
  const { user } = useAuth();
  const sim = useSimulation();
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [source, setSource] = useState<Source | null>(null);
  const [image, setImage] = useState<string | null>(null);
  const [videoUrl, setVideoUrl] = useState<string | null>(null);
  const [previewFrame, setPreviewFrame] = useState<string | null>(null);
  const [latestFrame, setLatestFrame] = useState<string | null>(null);
  const [detections, setDetections] = useState<Detection[] | null>(null);
  const [summary, setSummary] = useState<DetectionSummary | null>(null);
  const [lanes, setLanes] = useState(3);
  const [approach, setApproach] = useState<Direction>("north");
  const [scanning, setScanning] = useState(false);
  const [busy, setBusy] = useState(false);
  const [saving, setSaving] = useState(false);
  const [cameraEnabled, setCameraEnabled] = useState(false);

  useEffect(() => {
    if (!videoUrl) return undefined;
    return () => URL.revokeObjectURL(videoUrl);
  }, [videoUrl]);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    video.srcObject = streamRef.current;
    if (streamRef.current) void video.play().catch(() => {});
  }, [source, videoUrl, cameraEnabled]);

  const stopCamera = useCallback(() => {
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    setCameraEnabled(false);
    setScanning(false);
  }, []);

  const onFile = async (file?: File) => {
    if (!file) return;
    setScanning(false);
    stopCamera();
    setDetections(null);
    setSummary(null);
    setLatestFrame(null);
    setPreviewFrame(null);
    if (file.type.startsWith("image/")) {
      try {
        const dataUrl = await toDataUrl(file);
        setImage(dataUrl);
        setVideoUrl(null);
        setSource("image");
      } catch (error) {
        toast.error(error instanceof Error ? error.message : "Could not open this image");
      }
      return;
    }
    if (file.type.startsWith("video/")) {
      setImage(null);
      setSource("video");
      setVideoUrl(URL.createObjectURL(file));
      return;
    }
    toast.error("Choose an image or video file");
  };

  const currentFrame = useCallback(async () => {
    if (source === "image") return image;
    const video = videoRef.current;
    if (!video || video.readyState < HTMLMediaElement.HAVE_CURRENT_DATA || !video.videoWidth || !video.videoHeight) return null;
    const scale = Math.min(1, 1600 / Math.max(video.videoWidth, video.videoHeight));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(video.videoWidth * scale));
    canvas.height = Math.max(1, Math.round(video.videoHeight * scale));
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Could not capture the current video frame");
    context.drawImage(video, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL("image/jpeg", 0.82);
  }, [source, image]);

  const analyzeFrame = useCallback(async (frame: string) => {
    setBusy(true);
    try {
      const result = await detect({ data: { image: frame, lanes } });
      if (!result.ok) {
        toast.error(result.error);
        return false;
      }
      setDetections(result.detections);
      setSummary({ model: result.model, density: result.density, frameWidth: result.frameWidth, frameHeight: result.frameHeight });
      setLatestFrame(frame);
      setPreviewFrame(frame);
      return true;
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "YOLO/OpenCV detection failed");
      return false;
    } finally {
      setBusy(false);
    }
  }, [detect, lanes]);

  useEffect(() => {
    if (!scanning || (source !== "video" && source !== "webcam")) return;
    let cancelled = false;
    const scanFrames = async () => {
      const video = videoRef.current;
      if (source === "video" && video && video.paused) await video.play().catch(() => {});
      while (!cancelled) {
        if (source === "video" && video?.ended) break;
        const frame = await currentFrame().catch((error) => {
          toast.error(error instanceof Error ? error.message : "Could not read the video frame");
          return null;
        });
        if (frame) await analyzeFrame(frame);
        else await wait(250);
        if (!cancelled) await wait(1250);
      }
      if (!cancelled) setScanning(false);
    };
    void scanFrames();
    return () => {
      cancelled = true;
      if (source === "video") videoRef.current?.pause();
    };
  }, [scanning, source, currentFrame, analyzeFrame]);

  const startCamera = async () => {
    if (!navigator.mediaDevices?.getUserMedia) {
      toast.error("This browser does not provide camera access. Use HTTPS or upload a video.");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: "environment" }, width: { ideal: 1280 }, height: { ideal: 720 } },
        audio: false,
      });
      streamRef.current = stream;
      setImage(null);
      setVideoUrl(null);
      setPreviewFrame(null);
      setDetections(null);
      setSummary(null);
      setSource("webcam");
      setCameraEnabled(true);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not access the webcam");
    }
  };

  const saveLatest = async () => {
    if (!user || !latestFrame || !detections || !summary || !source) return;
    setSaving(true);
    try {
      await saveResult(user.id, latestFrame, lanes, detections, source, summary);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not save detection result");
    } finally {
      setSaving(false);
    }
  };

  const applyToSimulator = async () => {
    if (!detections) return;
    const counts: Record<VehicleClass, number> = { car: 0, motorcycle: 0, bus: 0, truck: 0 };
    for (const detection of detections) counts[detection.label]++;
    try {
      await sim.applyDetectionCounts(approach, counts);
      toast.success(`Saved the YOLO observation and applied ${detections.length} vehicles to the simulated ${approach} queue.`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not apply detection counts");
    }
  };

  const laneCounts = Array.from({ length: lanes }, (_, lane) => {
    const laneDetections = (detections ?? []).filter((detection) => laneOf(detection, lanes) === lane);
    return { detections: laneDetections, total: laneDetections.length };
  });

  return (
    <>
      <PageHeader title="Vehicle Detection" description="YOLO/OpenCV analysis of still images, sampled video, or webcam frames. Density is a per-frame estimate." />
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_360px]">
        <Panel title="Camera input" subtitle={summary ? `${summary.model} · ${summary.frameWidth} × ${summary.frameHeight}` : "No vehicle results are generated unless a configured vision service responds."}>
          <div className="mb-4 flex flex-wrap items-end gap-3">
            <Button asChild variant="outline">
              <label className="cursor-pointer"><Upload className="h-4 w-4" />Upload image or video<input type="file" accept="image/*,video/*" className="hidden" onChange={(event) => { void onFile(event.target.files?.[0]); event.currentTarget.value = ""; }} /></label>
            </Button>
            {!cameraEnabled ? <Button type="button" variant="outline" onClick={() => void startCamera()}><Camera className="h-4 w-4" />Use webcam</Button> : <Button type="button" variant="outline" onClick={stopCamera}><Square className="h-4 w-4" />Stop webcam</Button>}
            <div className="space-y-1">
              <Label className="text-xs">Lanes in view</Label>
              <Select value={String(lanes)} onValueChange={(value) => setLanes(Number(value))}>
                <SelectTrigger className="w-24"><SelectValue /></SelectTrigger>
                <SelectContent>{[1, 2, 3, 4, 5, 6].map((count) => <SelectItem key={count} value={String(count)}>{count}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            {source === "image" && <Button type="button" onClick={() => image && void analyzeFrame(image)} disabled={!image || busy}><ScanEye className="h-4 w-4" />{busy ? "Analyzing…" : "Analyze frame"}</Button>}
            {(source === "video" || source === "webcam") && <Button type="button" onClick={() => setScanning((active) => !active)} disabled={busy || (source === "webcam" && !cameraEnabled)}>{scanning ? <Square className="h-4 w-4" /> : <Activity className="h-4 w-4" />}{scanning ? "Stop analysis" : "Start sampled analysis"}</Button>}
          </div>

          {source === "image" && (previewFrame || image) ? (
            <FramePreview frame={previewFrame ?? image!} lanes={lanes} detections={detections} />
          ) : source === "video" || source === "webcam" ? (
            <div className="relative overflow-hidden rounded-xl border bg-slate-950">
              <video ref={videoRef} src={source === "video" ? videoUrl ?? undefined : undefined} autoPlay={source === "webcam"} muted playsInline controls={source === "video"} className="block max-h-[70vh] w-full" />
              <DetectionOverlay lanes={lanes} detections={detections} />
              <div className="border-t border-white/10 px-3 py-2 text-xs text-white/70">{source === "video" ? "Video is sampled while it plays; inference is performed on each captured frame." : "Webcam frames are sampled locally and sent to the configured YOLO service for inference."}</div>
            </div>
          ) : <Empty label="Upload an image/video or enable the webcam to begin." />}

          {source && <p className="mt-3 text-xs text-muted-foreground">Simulation only. Detection results do not control physical traffic lights.</p>}
        </Panel>

        <div className="space-y-4">
          <Stat label="Vehicles in latest frame" value={detections ? String(detections.length) : "—"} />
          <Stat label="Estimated frame density" value={summary?.density ?? "—"} hint="Based on detected vehicles per configured lane." />
          <Panel title="Lane counts" subtitle="Equal-width image strips; choose the approach before adding counts to the simulator.">
            {!detections ? <p className="text-sm text-muted-foreground">Analyze a frame to see vehicle classes by lane.</p> : (
              <div className="divide-y text-sm">
                {laneCounts.map((lane, index) => (
                  <div key={index} className="py-2">
                    <div className="flex justify-between font-semibold text-navy"><span>Lane {index + 1}</span><span className="num">{lane.total}</span></div>
                    <p className="text-xs text-muted-foreground">{(["car", "motorcycle", "bus", "truck"] as const).map((label) => `${label}: ${lane.detections.filter((item) => item.label === label).length}`).join(" · ")}</p>
                  </div>
                ))}
              </div>
            )}
            <div className="mt-4 space-y-2 border-t pt-3">
              <Label>Approach represented by this camera</Label>
              <Select value={approach} onValueChange={(value) => setApproach(value as Direction)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>{DIRECTIONS.map((direction) => <SelectItem key={direction} value={direction} className="capitalize">{direction}</SelectItem>)}</SelectContent>
              </Select>
              <p className="text-xs text-muted-foreground">Applying a frame adds its vehicle counts to the selected simulated queue. Repeated frames can count the same physical vehicles again.</p>
              <div className="flex flex-wrap gap-2">
                <Button type="button" variant="outline" onClick={() => void saveLatest()} disabled={!detections || saving}>{saving ? "Saving…" : "Save result"}</Button>
                <Button type="button" onClick={() => void applyToSimulator()} disabled={!detections || detections.length === 0}>Apply to simulator</Button>
              </div>
            </div>
          </Panel>
        </div>
      </div>
    </>
  );
}

function FramePreview({ frame, lanes, detections }: { frame: string; lanes: number; detections: Detection[] | null }) {
  return (
    <div className="relative overflow-hidden rounded-xl border bg-slate-950">
      <img src={frame} alt="Analyzed intersection frame" className="block max-h-[70vh] w-full object-contain" />
      <DetectionOverlay lanes={lanes} detections={detections} />
    </div>
  );
}

function DetectionOverlay({ lanes, detections }: { lanes: number; detections: Detection[] | null }) {
  return (
    <div className="pointer-events-none absolute inset-0">
      {Array.from({ length: lanes - 1 }, (_, index) => <div key={`lane-${index}`} className="absolute inset-y-0 border-l border-dashed border-sky-200/70" style={{ left: `${((index + 1) / lanes) * 100}%` }} />)}
      {detections?.map((detection, index) => (
        <div key={index} className="absolute border-2 border-amber-400" style={{ left: `${detection.box[0] * 100}%`, top: `${detection.box[1] * 100}%`, width: `${detection.box[2] * 100}%`, height: `${detection.box[3] * 100}%` }}>
          <span className="absolute -top-5 left-0 whitespace-nowrap rounded bg-amber-400 px-1 text-[10px] font-semibold text-slate-950">{detection.label} {Math.round(detection.confidence * 100)}%</span>
        </div>
      ))}
    </div>
  );
}

async function saveResult(
  uid: string,
  image: string,
  lanes: number,
  detections: Detection[],
  source: Source,
  summary: DetectionSummary,
) {
  const blob = await (await fetch(image)).blob();
  const path = `${uid}/${crypto.randomUUID()}.jpg`;
  const storage = supabase.storage.from("camera-uploads");
  const upload = await storage.upload(path, blob, { contentType: "image/jpeg", upsert: false });
  if (upload.error) throw new Error(`Could not save frame: ${upload.error.message}`);
  const lane_counts = Array.from({ length: lanes }, (_, lane) => detections.filter((detection) => laneOf(detection, lanes) === lane).length);
  const { error } = await supabase.from("camera_detections").insert({
    user_id: uid,
    image_path: path,
    lanes,
    total: detections.length,
    lane_counts,
    detections: detections as never,
    source,
    model: summary.model,
    density: summary.density,
  });
  if (error) {
    await storage.remove([path]);
    throw new Error(`Could not save detection record: ${error.message}`);
  }
  toast.success("Detection result saved to Camera Dashboard.");
}
