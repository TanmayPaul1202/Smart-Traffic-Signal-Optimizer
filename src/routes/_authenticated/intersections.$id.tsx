import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis, Legend } from "recharts";
import { ArrowLeft, TrafficCone, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/app-shell";
import { Panel, Loading, ErrorState, Empty, StatusBadge, Stat, fmt } from "@/components/kit";
import { eventsQuery, intersectionsQuery, snapshotsQuery, type Intersection } from "@/lib/queries";
import { byHour, modeSummary } from "@/lib/charts";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { useSimulation } from "@/hooks/use-simulation";
import { lightFor, DIRECTIONS } from "@/lib/traffic/engine";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

export const Route = createFileRoute("/_authenticated/intersections/$id")({
  head: () => ({ meta: [{ title: "Intersection details – Smart Traffic Signal Optimizer" }, { name: "description", content: "Signal status, configuration and monitoring." }] }),
  component: Detail,
});

function Detail() {
  const { id } = Route.useParams();
  const ints = useQuery(intersectionsQuery);
  const snaps = useQuery(snapshotsQuery(24, id));
  const evs = useQuery(eventsQuery(id, 30));
  const sim = useSimulation();
  const navigate = useNavigate();
  const i = ints.data?.find((x) => x.id === id);
  if (ints.isLoading) return <Loading />;
  if (ints.error) return <ErrorState error={ints.error} />;
  if (!i) return <Empty label="Intersection not found"><Button asChild variant="outline"><Link to="/intersections">Back</Link></Button></Empty>;
  const chart = byHour(snaps.data ?? []);
  const sum = modeSummary(snaps.data ?? []);
  const isLive = sim.intersection?.id === i.id;

  return (
    <>
      <PageHeader
        title={`${i.code} · ${i.name}`}
        description={`${i.zone} zone · ${i.mode} mode`}
        actions={
          <>
            <Button variant="ghost" asChild><Link to="/intersections"><ArrowLeft className="h-4 w-4" />All</Link></Button>
            <Button
              disabled={i.status !== "online"}
              onClick={() => {
                sim.selectIntersection(i.id);
                navigate({ to: "/simulator" });
              }}
            >
              <TrafficCone className="h-4 w-4" />Open in simulator
            </Button>
          </>
        }
      />
      <div className="grid gap-3 sm:grid-cols-4">
        <Stat label="Status" value={<StatusBadge status={i.status} />} />
        <Stat label="Avg wait (adaptive)" value={`${fmt(sum.adaptive.wait, 1)}s`} />
        <Stat label="Avg wait (fixed)" value={`${fmt(sum.fixed.wait, 1)}s`} />
        <Stat label="Vehicles (24h)" value={fmt(sum.adaptive.vehicles + sum.fixed.vehicles)} />
      </div>
      <div className="mt-6 grid gap-6 xl:grid-cols-[1fr_380px]">
        <div className="space-y-6">
          <Panel title="Signal status" subtitle={isLive ? "Live from simulator" : "Open in simulator to view live state"}>
            <div className="grid grid-cols-4 gap-3">
              {DIRECTIONS.map((d) => {
                const l = isLive ? lightFor(sim.state, d) : "red";
                const cls = ({ green: "bg-signal-green", amber: "bg-signal-amber", red: "bg-signal-red" } as Record<string, string>)[l];
                return (
                  <div key={d} className="rounded-lg border p-3 text-center">
                    <span className={`mx-auto block h-4 w-4 rounded-full ${isLive ? cls : "bg-signal-off"}`} />
                    <p className="mt-2 text-xs uppercase text-muted-foreground">{d}</p>
                    <p className="font-semibold text-navy num">{isLive ? `${sim.state.queues[d]} veh` : "—"}</p>
                  </div>
                );
              })}
            </div>
          </Panel>
          <Panel title="Waiting time (24h)">
            {chart.length === 0 ? <Empty label="No snapshots yet" /> : (
              <div className="h-60">
                <ResponsiveContainer>
                  <LineChart data={chart}>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                    <XAxis dataKey="hour" fontSize={11} minTickGap={30} />
                    <YAxis fontSize={11} />
                    <Tooltip /><Legend />
                    <Line dataKey="fixedWait" name="Fixed" stroke="var(--chart-5)" dot={false} connectNulls />
                    <Line dataKey="adaptiveWait" name="Adaptive" stroke="var(--chart-2)" dot={false} connectNulls />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            )}
          </Panel>
          <Panel title="Signal events">
            {evs.isLoading ? <Loading /> : !evs.data?.length ? <Empty label="No events" /> : (
              <div className="max-h-72 divide-y overflow-auto text-sm">
                {evs.data.map((e) => (
                  <div key={e.id} className="flex gap-3 py-2">
                    <span className="w-40 shrink-0 text-xs text-muted-foreground">{new Date(e.created_at).toLocaleString()}</span>
                    <span className="w-36 shrink-0 font-semibold text-navy">{e.event_type}</span>
                    <span className="text-muted-foreground">{e.detail}</span>
                  </div>
                ))}
              </div>
            )}
          </Panel>
        </div>
        <ConfigForm i={i} />
      </div>
    </>
  );
}

function ConfigForm({ i }: { i: Intersection }) {
  const { can, user } = useAuth();
  const qc = useQueryClient();
  const navigate = useNavigate();
  const editable = can("admin", "engineer");
  const [f, setF] = useState(i);
  useEffect(() => setF(i), [i]);
  const num = (k: keyof Intersection) => (
    <div className="space-y-1">
      <Label className="text-xs">{String(k).replace("_", " ")} (s)</Label>
      <Input type="number" disabled={!editable} value={f[k] as number} onChange={(e) => setF({ ...f, [k]: Number(e.target.value) })} />
    </div>
  );
  const save = useMutation({
    mutationFn: async () => {
      if (f.min_green > f.max_green) throw new Error("Minimum green cannot exceed maximum green");
      if (f.min_green < f.ped_crossing) throw new Error("Minimum green must cover pedestrian crossing time");
      const { error } = await supabase
        .from("intersections")
        .update({ name: f.name, status: f.status, mode: f.mode, min_green: f.min_green, max_green: f.max_green, fixed_green: f.fixed_green, amber: f.amber, all_red: f.all_red, ped_crossing: f.ped_crossing, updated_at: new Date().toISOString() })
        .eq("id", i.id);
      if (error) throw error;
      await supabase.from("signal_events").insert({ intersection_id: i.id, event_type: "config_change", detail: `Config updated: ${f.mode}, green ${f.min_green}-${f.max_green}s, status ${f.status}`, created_by: user!.id });
    },
    onSuccess: () => {
      toast.success("Configuration saved");
      qc.invalidateQueries({ queryKey: ["intersections"] });
      qc.invalidateQueries({ queryKey: ["events"] });
    },
    onError: (e: Error) => toast.error(e.message.includes("check") ? "A value is outside the allowed safety range" : e.message),
  });
  const del = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from("intersections").delete().eq("id", i.id);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Intersection deleted");
      qc.invalidateQueries({ queryKey: ["intersections"] });
      navigate({ to: "/intersections" });
    },
    onError: (e: Error) => toast.error(e.message),
  });
  return (
    <Panel title="Configuration" subtitle={editable ? "Admin / engineer can edit" : "Read-only for your role"}>
      <div className="space-y-3">
        <div className="space-y-1"><Label className="text-xs">Name</Label><Input disabled={!editable} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></div>
        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1">
            <Label className="text-xs">Status</Label>
            <Select disabled={!editable} value={f.status} onValueChange={(status) => setF({ ...f, status })}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent><SelectItem value="online">Online</SelectItem><SelectItem value="maintenance">Maintenance</SelectItem><SelectItem value="offline">Offline</SelectItem></SelectContent>
            </Select>
          </div>
          <div className="space-y-1">
            <Label className="text-xs">Mode</Label>
            <Select disabled={!editable} value={f.mode} onValueChange={(mode) => setF({ ...f, mode })}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent><SelectItem value="adaptive">Adaptive</SelectItem><SelectItem value="fixed">Fixed-time</SelectItem></SelectContent>
            </Select>
          </div>
          {num("min_green")}{num("max_green")}{num("fixed_green")}{num("amber")}{num("all_red")}{num("ped_crossing")}
        </div>
        {editable && (
          <div className="flex gap-2 pt-2">
            <Button className="flex-1" onClick={() => save.mutate()} disabled={save.isPending}>Save configuration</Button>
            {can("admin") && (
              <Button variant="outline" size="icon" aria-label="Delete" onClick={() => confirm("Delete this intersection and its data?") && del.mutate()}>
                <Trash2 className="h-4 w-4" />
              </Button>
            )}
          </div>
        )}
      </div>
    </Panel>
  );
}
