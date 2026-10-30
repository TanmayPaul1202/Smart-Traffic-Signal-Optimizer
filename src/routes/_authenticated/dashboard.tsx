import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Area, AreaChart, CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis, Legend } from "recharts";
import { Car, Clock, MapPin, Siren, Signal, Activity } from "lucide-react";
import { PageHeader } from "@/components/app-shell";
import { Panel, Stat, Loading, ErrorState, Empty, StatusBadge, SourceBadge, fmt } from "@/components/kit";
import { IntersectionView } from "@/components/intersection-view";
import { emergenciesQuery, intersectionsQuery, snapshotsQuery } from "@/lib/queries";
import { byHour } from "@/lib/charts";
import { useSimulation } from "@/hooks/use-simulation";
import { metrics } from "@/lib/traffic/engine";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/_authenticated/dashboard")({
  head: () => ({ meta: [{ title: "Dashboard – Smart Traffic Signal Optimizer" }, { name: "description", content: "City-wide traffic command overview." }] }),
  component: Dashboard,
});

function congestion(q: number) {
  if (q > 60) return { label: "Severe", tone: "danger" as const };
  if (q > 30) return { label: "Heavy", tone: "warning" as const };
  return { label: "Moderate", tone: "success" as const };
}

function Dashboard() {
  const ints = useQuery(intersectionsQuery);
  const snaps = useQuery(snapshotsQuery(24));
  const ems = useQuery(emergenciesQuery);
  const sim = useSimulation();
  const live = metrics(sim.state);

  if (ints.isLoading || snaps.isLoading) return <Loading label="Loading command center…" />;
  if (ints.error || snaps.error) return <ErrorState error={ints.error ?? snaps.error} />;

  const rows = snaps.data ?? [];
  const chart = byHour(rows);
  const active = (ints.data ?? []).filter((i) => i.status === "online").length;
  const vehicles = rows.reduce((a, r) => a + r.vehicles_total, 0);
  const avgWait = rows.length ? rows.reduce((a, r) => a + Number(r.avg_wait_s), 0) / rows.length : 0;
  const openEm = (ems.data ?? []).filter((e) => e.status === "pending" || e.status === "active").length;
  const latestByInt = new Map<string, (typeof rows)[number]>();
  rows.forEach((r) => latestByInt.set(r.intersection_id, r));
  const c = congestion(live.queueTotal);

  return (
    <>
      <PageHeader title="Command Center" description="Persisted simulation and YOLO/OpenCV observation data. Signal behavior is simulated; fuel and CO₂ are estimates." actions={<SourceBadge source="simulation" />} />
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-6">
        <Stat label="Intersections" value={ints.data?.length ?? 0} icon={<MapPin className="h-4 w-4" />} />
        <Stat label="Active signals" value={active * 4} hint={`${active} online junctions × 4`} icon={<Signal className="h-4 w-4" />} tone="success" />
        <Stat label="Vehicles (24h)" value={fmt(vehicles)} hint="Recorded snapshots" icon={<Car className="h-4 w-4" />} />
        <Stat label="Avg wait" value={`${fmt(avgWait, 1)}s`} icon={<Clock className="h-4 w-4" />} />
        <Stat label="Live congestion" value={c.label} hint={`${live.queueTotal} vehicles queued`} tone={c.tone} icon={<Activity className="h-4 w-4" />} />
        <Stat label="Emergency open" value={openEm} tone={openEm ? "danger" : "default"} icon={<Siren className="h-4 w-4" />} />
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-[1fr_380px]">
        <Panel title="Traffic volume (24h)" subtitle="Vehicles per hour across all intersections">
          {chart.length === 0 ? <Empty label="No data recorded yet" /> : (
            <div className="h-64">
              <ResponsiveContainer>
                <AreaChart data={chart}>
                  <defs>
                    <linearGradient id="vol" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="var(--chart-1)" stopOpacity={0.35} />
                      <stop offset="100%" stopColor="var(--chart-1)" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                  <XAxis dataKey="hour" fontSize={11} minTickGap={30} />
                  <YAxis fontSize={11} />
                  <Tooltip />
                  <Area dataKey="volume" stroke="var(--chart-1)" fill="url(#vol)" strokeWidth={2} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </Panel>
        <Panel title={`Live: ${sim.intersection?.code ?? ""}`} subtitle={`${sim.mode} mode`} actions={<Button size="sm" variant="outline" asChild><Link to="/simulator">Open</Link></Button>}>
          <IntersectionView state={sim.state} emergencyDir={sim.state.emergency?.direction} />
        </Panel>
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-2">
        <Panel title="Average waiting time: fixed vs adaptive" subtitle="Seconds per vehicle">
          <div className="h-60">
            <ResponsiveContainer>
              <LineChart data={chart}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                <XAxis dataKey="hour" fontSize={11} minTickGap={30} />
                <YAxis fontSize={11} />
                <Tooltip />
                <Legend />
                <Line dataKey="fixedWait" name="Fixed-time" stroke="var(--chart-5)" dot={false} strokeWidth={2} connectNulls />
                <Line dataKey="adaptiveWait" name="Adaptive" stroke="var(--chart-2)" dot={false} strokeWidth={2} connectNulls />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </Panel>
        <Panel title="Intersection status">
          <div className="divide-y">
            {(ints.data ?? []).map((i) => {
              const l = latestByInt.get(i.id);
              const q = l ? l.queue_north + l.queue_south + l.queue_east + l.queue_west : 0;
              const cg = congestion(q);
              return (
                <Link key={i.id} to="/intersections/$id" params={{ id: i.id }} className="flex items-center gap-3 py-2.5 text-sm hover:bg-muted/50">
                  <span className="w-16 font-semibold text-navy num">{i.code}</span>
                  <span className="flex-1 truncate">{i.name}</span>
                  <span className="hidden text-xs text-muted-foreground sm:inline">{i.mode}</span>
                  {i.status === "online" && l && <span className="text-xs text-muted-foreground">{cg.label}</span>}
                  <StatusBadge status={i.status} />
                </Link>
              );
            })}
          </div>
        </Panel>
      </div>
    </>
  );
}
