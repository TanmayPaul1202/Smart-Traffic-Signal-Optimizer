import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Area, AreaChart, CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis, Legend } from "recharts";
import { ArrowUpRight, Car, Clock, MapPin, Siren, Signal, Activity } from "lucide-react";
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
      <PageHeader
        title="Command Center"
        description="Persisted simulation and YOLO/OpenCV observation data. Signal behavior is simulated; fuel and CO₂ are estimates."
        actions={
          <>
            <SourceBadge source="simulation" />
            <Button size="sm" asChild>
              <Link to="/simulator">Open simulator <ArrowUpRight className="ml-1 h-4 w-4" /></Link>
            </Button>
          </>
        }
      />
      <section className="relative mb-6 grid gap-5 overflow-hidden rounded-2xl border border-sky-900/20 bg-gradient-to-br from-slate-950 via-blue-950 to-cyan-950 p-5 text-white shadow-xl shadow-blue-950/10 sm:p-6 lg:grid-cols-[1fr_auto] lg:items-center">
        <div aria-hidden="true" className="pointer-events-none absolute -right-12 -top-32 h-72 w-72 rounded-full bg-cyan-400/20 blur-3xl" />
        <div aria-hidden="true" className="pointer-events-none absolute -bottom-36 left-1/3 h-64 w-64 rounded-full bg-blue-500/20 blur-3xl" />
        <div className="relative">
          <div className="inline-flex items-center gap-2 rounded-full border border-cyan-200/20 bg-white/10 px-3 py-1 text-[10px] font-semibold uppercase tracking-[.16em] text-cyan-100">
            <span className="relative flex h-2 w-2">
              {sim.running && <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-300 opacity-50" />}
              <span className={`relative inline-flex h-2 w-2 rounded-full ${sim.running ? "bg-emerald-300" : "bg-amber-300"}`} />
            </span>
            {sim.running ? "Simulation running" : "Simulation paused"}
          </div>
          <h2 className="mt-3 text-xl font-semibold tracking-tight sm:text-2xl">Network at a glance</h2>
          <p className="mt-1 max-w-2xl text-sm leading-6 text-blue-100/75">A live view of the local intersection model alongside saved observations. This dashboard does not control roadside signals.</p>
        </div>
        <div className="relative grid grid-cols-2 gap-3 lg:min-w-[330px]">
          <div className="rounded-xl border border-white/10 bg-white/[.08] p-3 backdrop-blur-sm">
            <p className="text-[10px] font-semibold uppercase tracking-[.14em] text-blue-100/65">Current phase</p>
            <p className="mt-1 text-lg font-semibold">{sim.state.phase === "NS" ? "North · South" : "East · West"}</p>
            <p className="mt-0.5 text-xs capitalize text-blue-100/70">{sim.state.light} · {sim.state.remaining}s remaining</p>
          </div>
          <div className="rounded-xl border border-white/10 bg-white/[.08] p-3 backdrop-blur-sm">
            <p className="text-[10px] font-semibold uppercase tracking-[.14em] text-blue-100/65">Priority status</p>
            <p className="mt-1 text-lg font-semibold">{sim.state.emergency ? "Active" : "Standby"}</p>
            <p className="mt-0.5 text-xs text-blue-100/70">{sim.state.emergency ? `${sim.state.emergency.direction} approach` : "No active simulator request"}</p>
          </div>
        </div>
      </section>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-6">
        <Stat label="Intersections" value={ints.data?.length ?? 0} icon={<MapPin className="h-4 w-4" />} />
        <Stat label="Active signals" value={active * 4} hint={`${active} online junctions × 4`} icon={<Signal className="h-4 w-4" />} tone="success" />
        <Stat label="Vehicles (24h)" value={fmt(vehicles)} hint="From saved snapshots" icon={<Car className="h-4 w-4" />} />
        <Stat label="Avg wait" value={`${fmt(avgWait, 1)}s`} hint="Seconds per vehicle" icon={<Clock className="h-4 w-4" />} tone={avgWait > 60 ? "danger" : avgWait > 30 ? "warning" : "default"} />
        <Stat label="Live congestion" value={c.label} hint={`${live.queueTotal} vehicles queued`} tone={c.tone} icon={<Activity className="h-4 w-4" />} />
        <Stat label="Emergency open" value={openEm} tone={openEm ? "danger" : "default"} icon={<Siren className="h-4 w-4" />} />
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-[1fr_380px]">
        <Panel title="Traffic volume (24h)" subtitle="Recorded vehicles per hour across all intersections" className="flex min-h-[380px] flex-col border-sky-200/70 bg-gradient-to-br from-white via-white to-sky-50/50 shadow-lg shadow-sky-950/[.04]">
          {chart.length === 0 ? <Empty label="No data recorded yet" /> : (
            <div className="min-h-[280px] flex-1">
              <ResponsiveContainer>
                <AreaChart data={chart}>
                  <defs>
                    <linearGradient id="vol" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="var(--chart-1)" stopOpacity={0.35} />
                      <stop offset="100%" stopColor="var(--chart-1)" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                  <XAxis dataKey="hour" fontSize={11} minTickGap={30} tickMargin={8} />
                  <YAxis fontSize={11} tickMargin={8} allowDecimals={false} width={40} />
                  <Tooltip
                    labelFormatter={(label) => `Hour: ${label}`}
                    formatter={(value) => [`${Number(value).toLocaleString()} vehicles`, "Recorded volume"]}
                    contentStyle={{ borderRadius: 12, borderColor: "var(--border)", boxShadow: "0 8px 24px rgba(20,45,90,.12)" }}
                  />
                  <Area dataKey="volume" name="Recorded volume" type="monotone" stroke="var(--chart-1)" fill="url(#vol)" strokeWidth={2.5} dot={{ r: 3 }} activeDot={{ r: 5 }} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
          {chart.length === 1 && <p className="mt-2 text-xs text-muted-foreground">Only one hour has saved observations in this period. More points appear as snapshots are recorded.</p>}
        </Panel>
        <Panel title="Live simulator" subtitle={sim.intersection ? `${sim.intersection.code} · ${sim.intersection.name} · ${sim.mode} mode` : `${sim.mode} mode · no intersection selected`} actions={<Button size="sm" variant="outline" asChild><Link to="/simulator">Details <ArrowUpRight className="ml-1 h-3.5 w-3.5" /></Link></Button>} className="border-cyan-200/70 bg-gradient-to-br from-white to-cyan-50/50 shadow-lg shadow-cyan-950/[.04]">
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
