import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Bar, BarChart, CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { PageHeader } from "@/components/app-shell";
import { Panel, Stat, Loading, ErrorState, Empty, fmt } from "@/components/kit";
import { intersectionsQuery, snapshotsQuery } from "@/lib/queries";
import { byHour, modeSummary } from "@/lib/charts";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

export const Route = createFileRoute("/_authenticated/analytics")({
  head: () => ({ meta: [{ title: "Traffic Analytics – Smart Traffic Signal Optimizer" }, { name: "description", content: "Volume, waiting time, queues, efficiency and estimated emissions." }] }),
  component: Analytics,
});

const SOURCES = [
  { v: "all", l: "All sources" },
  { v: "seed", l: "Seeded demo" },
  { v: "simulation", l: "Simulation" },
  { v: "ai_detection", l: "AI detection" },
  { v: "demo_detection", l: "Demo detection" },
];

function Analytics() {
  const [hours, setHours] = useState("24");
  const [iid, setIid] = useState("all");
  const [source, setSource] = useState("all");
  const ints = useQuery(intersectionsQuery);
  const q = useQuery(snapshotsQuery(Number(hours), iid === "all" ? undefined : iid));
  const rows = (q.data ?? []).filter((r) => source === "all" || r.source === source);
  const chart = byHour(rows);
  const sum = modeSummary(rows);
  const red = sum.fixed.wait > 0 ? ((sum.fixed.wait - sum.adaptive.wait) / sum.fixed.wait) * 100 : 0;

  const axis = { fontSize: 11 };
  return (
    <>
      <PageHeader
        title="Traffic Analytics"
        description="Fuel and CO₂ are estimates derived from idle time (≈1 L/h per idling vehicle, 2.31 kg CO₂/L). Not real-world measurements."
        actions={
          <>
            <Select value={iid} onValueChange={setIid}>
              <SelectTrigger className="w-56"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All intersections</SelectItem>
                {ints.data?.map((i) => <SelectItem key={i.id} value={i.id}>{i.code} · {i.name}</SelectItem>)}
              </SelectContent>
            </Select>
            <Select value={source} onValueChange={setSource}>
              <SelectTrigger className="w-40"><SelectValue /></SelectTrigger>
              <SelectContent>{SOURCES.map((s) => <SelectItem key={s.v} value={s.v}>{s.l}</SelectItem>)}</SelectContent>
            </Select>
            <Select value={hours} onValueChange={setHours}>
              <SelectTrigger className="w-32"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="6">Last 6h</SelectItem>
                <SelectItem value="24">Last 24h</SelectItem>
                <SelectItem value="168">Last 7 days</SelectItem>
              </SelectContent>
            </Select>
          </>
        }
      />
      {q.isLoading ? <Loading /> : q.error ? <ErrorState error={q.error} /> : rows.length === 0 ? <Empty label="No snapshots match these filters" /> : (
        <>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
            <Stat label="Vehicle volume" value={fmt(sum.adaptive.vehicles + sum.fixed.vehicles)} />
            <Stat label="Wait reduction" value={`${fmt(red, 1)}%`} hint="Adaptive vs fixed avg" tone="success" />
            <Stat label="Signal efficiency" value={`${fmt(sum.adaptive.eff, 1)}%`} hint={`Fixed: ${fmt(sum.fixed.eff, 1)}%`} />
            <Stat label="Est. fuel" value={`${fmt(sum.adaptive.fuel + sum.fixed.fuel, 1)} L`} />
            <Stat label="Est. CO₂" value={`${fmt(sum.adaptive.co2 + sum.fixed.co2, 1)} kg`} />
          </div>
          <div className="mt-6 grid gap-6 xl:grid-cols-2">
            <Panel title="Vehicle volume">
              <div className="h-60"><ResponsiveContainer><BarChart data={chart}><CartesianGrid strokeDasharray="3 3" stroke="var(--border)" /><XAxis dataKey="hour" {...axis} minTickGap={30} /><YAxis {...axis} /><Tooltip /><Bar dataKey="volume" fill="var(--chart-1)" radius={[3, 3, 0, 0]} /></BarChart></ResponsiveContainer></div>
            </Panel>
            <Panel title="Average waiting time (s)">
              <div className="h-60"><ResponsiveContainer><LineChart data={chart}><CartesianGrid strokeDasharray="3 3" stroke="var(--border)" /><XAxis dataKey="hour" {...axis} minTickGap={30} /><YAxis {...axis} /><Tooltip /><Legend /><Line dataKey="fixedWait" name="Fixed" stroke="var(--chart-5)" dot={false} connectNulls strokeWidth={2} /><Line dataKey="adaptiveWait" name="Adaptive" stroke="var(--chart-2)" dot={false} connectNulls strokeWidth={2} /></LineChart></ResponsiveContainer></div>
            </Panel>
            <Panel title="Queue length (vehicles)">
              <div className="h-60"><ResponsiveContainer><LineChart data={chart}><CartesianGrid strokeDasharray="3 3" stroke="var(--border)" /><XAxis dataKey="hour" {...axis} minTickGap={30} /><YAxis {...axis} /><Tooltip /><Line dataKey="queue" stroke="var(--chart-3)" dot={false} strokeWidth={2} /></LineChart></ResponsiveContainer></div>
            </Panel>
            <Panel title="Estimated fuel (L) & CO₂ (kg)" subtitle="Estimates only">
              <div className="h-60"><ResponsiveContainer><BarChart data={chart}><CartesianGrid strokeDasharray="3 3" stroke="var(--border)" /><XAxis dataKey="hour" {...axis} minTickGap={30} /><YAxis {...axis} /><Tooltip /><Legend /><Bar dataKey="fuel" name="Fuel L" fill="var(--chart-3)" /><Bar dataKey="co2" name="CO₂ kg" fill="var(--chart-4)" /></BarChart></ResponsiveContainer></div>
            </Panel>
            <Panel title="Fixed-time vs adaptive" className="xl:col-span-2">
              <div className="h-60">
                <ResponsiveContainer>
                  <BarChart data={[
                    { k: "Avg wait (s)", Fixed: +sum.fixed.wait.toFixed(1), Adaptive: +sum.adaptive.wait.toFixed(1) },
                    { k: "Efficiency (%)", Fixed: +sum.fixed.eff.toFixed(1), Adaptive: +sum.adaptive.eff.toFixed(1) },
                    { k: "Est. fuel (L)", Fixed: +sum.fixed.fuel.toFixed(1), Adaptive: +sum.adaptive.fuel.toFixed(1) },
                    { k: "Est. CO₂ (kg)", Fixed: +sum.fixed.co2.toFixed(1), Adaptive: +sum.adaptive.co2.toFixed(1) },
                  ]}>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" /><XAxis dataKey="k" {...axis} /><YAxis {...axis} /><Tooltip /><Legend />
                    <Bar dataKey="Fixed" fill="var(--chart-5)" radius={[3, 3, 0, 0]} /><Bar dataKey="Adaptive" fill="var(--chart-1)" radius={[3, 3, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </Panel>
          </div>
        </>
      )}
    </>
  );
}
