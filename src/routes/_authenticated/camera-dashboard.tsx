import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { Pause, Play } from "lucide-react";
import { PageHeader } from "@/components/app-shell";
import { Panel, Stat, Loading, Empty, ErrorState, fmt } from "@/components/kit";
import { IntersectionView } from "@/components/intersection-view";
import { useSimulation } from "@/hooks/use-simulation";
import { useAuth } from "@/hooks/use-auth";
import { supabase } from "@/integrations/supabase/client";
import { DIRECTIONS, metrics } from "@/lib/traffic/engine";
import { Button } from "@/components/ui/button";
import { IntersectionPicker } from "./simulator";

export const Route = createFileRoute("/_authenticated/camera-dashboard")({
  head: () => ({
    meta: [
      { title: "Camera & Simulator Dashboard – Smart Traffic Signal Optimizer" },
      { name: "description", content: "Officers' uploaded camera photos and AI vehicle counts beside the live simulator." },
      { property: "og:title", content: "Camera & Simulator Dashboard – Smart Traffic Signal Optimizer" },
      { property: "og:description", content: "Compare AI camera counts with the live intersection simulator." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: CameraDashboard,
});

type Row = { id: string; user_id: string; image_path: string; lanes: number; total: number; lane_counts: number[]; source: "image" | "video" | "webcam"; model: string; density: "low" | "moderate" | "high"; created_at: string; url: string | null };

function CameraDashboard() {
  const { user, can } = useAuth();
  const sim = useSimulation();
  const queryClient = useQueryClient();
  const [sel, setSel] = useState<string | null>(null);
  const q = useQuery({
    queryKey: ["camera_detections", user?.id],
    enabled: !!user,
    queryFn: async (): Promise<Row[]> => {
      const { data, error } = await supabase.from("camera_detections").select("id,user_id,image_path,lanes,total,lane_counts,source,model,density,created_at").order("created_at", { ascending: false }).limit(30);
      if (error) throw error;
      const paths = (data ?? []).map((r) => r.image_path);
      const signed = paths.length ? (await supabase.storage.from("camera-uploads").createSignedUrls(paths, 3600)).data ?? [] : [];
      return (data ?? []).map((r) => ({ ...r, lane_counts: r.lane_counts as number[], url: signed.find((s) => s.path === r.image_path)?.signedUrl ?? null }));
    },
  });
  useEffect(() => {
    if (!user) return;
    const channel = supabase
      .channel(`camera-detections-${user.id}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "camera_detections" }, () => {
        void queryClient.invalidateQueries({ queryKey: ["camera_detections", user.id] });
      })
      .subscribe();
    return () => { void supabase.removeChannel(channel); };
  }, [user, queryClient]);
  const rows = q.data ?? [];
  const cur = rows.find((r) => r.id === sel) ?? rows[0];
  const m = metrics(sim.state);
  const simTotal = DIRECTIONS.reduce((a, d) => a + sim.state.queues[d], 0);

  return (
    <>
      <PageHeader
        title="Camera & Simulator Dashboard"
        description={can("admin") ? "All officers' uploads beside the live simulator." : "Your uploaded photos beside the live simulator."}
        actions={
          <>
            <IntersectionPicker />
            <Button variant="outline" onClick={() => sim.setRunning(!sim.running)}>
              {sim.running ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}{sim.running ? "Pause" : "Run"}
            </Button>
          </>
        }
      />
      <div className="mb-6 grid gap-3 sm:grid-cols-4">
        <Stat label="Photos uploaded" value={fmt(rows.length)} />
        <Stat label="AI count (selected photo)" value={cur ? fmt(cur.total) : "—"} />
        <Stat label="Simulator vehicles queued" value={fmt(simTotal)} />
        <Stat label="Simulator avg wait" value={`${fmt(m.avgWait ?? 0, 1)}s`} />
      </div>
      <div className="grid gap-6 xl:grid-cols-2">
        <Panel title="Detection result" subtitle={cur ? `${new Date(cur.created_at).toLocaleString()} · ${cur.source} · ${cur.model} · ${cur.density} density estimate` : "Persisted YOLO/OpenCV results update live."}>
          {q.isLoading ? <Loading /> : q.error ? <ErrorState error={q.error} /> : !cur ? (
            <Empty label="No photos uploaded yet"><Button asChild variant="outline"><Link to="/detection">Upload a photo</Link></Button></Empty>
          ) : (
            <>
              {cur.url ? <img src={cur.url} alt="Camera upload" className="w-full rounded-lg border" /> : <Empty label="Photo unavailable" />}
              <div className="mt-3 grid gap-2" style={{ gridTemplateColumns: `repeat(${cur.lanes}, minmax(0,1fr))` }}>
                {cur.lane_counts.map((c, l) => (
                  <div key={l} className="rounded-lg border p-2 text-center">
                    <p className="text-xs text-muted-foreground">Lane {l + 1}</p>
                    <p className="font-semibold text-navy num">{c}</p>
                  </div>
                ))}
              </div>
            </>
          )}
        </Panel>
        <Panel title="Live simulator" subtitle={sim.intersection ? `${sim.intersection.code} · ${sim.intersection.name} — simulated values` : "Pick an intersection"}>
          <IntersectionView state={sim.state} />
          <div className="mt-3 grid grid-cols-4 gap-2">
            {DIRECTIONS.map((d) => (
              <div key={d} className="rounded-lg border p-2 text-center">
                <p className="text-xs uppercase text-muted-foreground">{d}</p>
                <p className="font-semibold text-navy num">{sim.state.queues[d]}</p>
              </div>
            ))}
          </div>
        </Panel>
      </div>
      {rows.length > 1 && (
        <Panel title="All uploads" className="mt-6">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-6">
            {rows.map((r) => (
              <button key={r.id} onClick={() => setSel(r.id)} className={`overflow-hidden rounded-lg border text-left ${r.id === cur?.id ? "ring-2 ring-primary" : ""}`}>
                {r.url && <img src={r.url} alt="Camera upload thumbnail" className="aspect-video w-full object-cover" />}
                <p className="p-1 text-xs"><span className="font-semibold">{r.total} vehicles</span> · {new Date(r.created_at).toLocaleDateString()}</p>
              </button>
            ))}
          </div>
        </Panel>
      )}
    </>
  );
}
