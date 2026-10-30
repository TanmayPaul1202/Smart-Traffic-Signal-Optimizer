import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { PageHeader } from "@/components/app-shell";
import { Panel, Stat, fmt } from "@/components/kit";
import { useSimulation } from "@/hooks/use-simulation";
import { allocateGreen, compareModes, DEMAND_PRESETS, DIRECTIONS, type Direction } from "@/lib/traffic/engine";
import { Slider } from "@/components/ui/slider";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Label } from "@/components/ui/label";

export const Route = createFileRoute("/_authenticated/optimizer")({
  head: () => ({ meta: [{ title: "Adaptive Signal Optimizer – Smart Traffic Signal Optimizer" }, { name: "description", content: "Compare adaptive and fixed-time signal control." }] }),
  component: OptimizerPage,
});

function OptimizerPage() {
  const { config, state } = useSimulation();
  const [preset, setPreset] = useState("Morning peak (N-S heavy)");
  const [minutes, setMinutes] = useState(30);
  const [minG, setMinG] = useState(config.minGreen);
  const [maxG, setMaxG] = useState(config.maxGreen);
  const [fixedG, setFixedG] = useState(config.fixedGreen);
  const base = { ...config, minGreen: minG, maxGreen: Math.max(maxG, minG), fixedGreen: fixedG };
  const rates = DEMAND_PRESETS[preset] as Record<Direction, number>;
  const result = useMemo(() => compareModes(base, rates, minutes * 60), [preset, minutes, minG, maxG, fixedG, config.amber, config.allRed, config.pedCrossing]); // eslint-disable-line react-hooks/exhaustive-deps
  const pct = (a: number, f: number) => (f > 0 ? ((f - a) / f) * 100 : 0);
  const chart = [
    { metric: "Avg wait (s)", Adaptive: +result.adaptive.avgWait.toFixed(1), Fixed: +result.fixed.avgWait.toFixed(1) },
    { metric: "Queue left", Adaptive: result.adaptive.queueTotal, Fixed: result.fixed.queueTotal },
    { metric: "Est. fuel (L)", Adaptive: +result.adaptive.fuelL.toFixed(2), Fixed: +result.fixed.fuelL.toFixed(2) },
    { metric: "Est. CO₂ (kg)", Adaptive: +result.adaptive.co2Kg.toFixed(2), Fixed: +result.fixed.co2Kg.toFixed(2) },
  ];
  const live = (["NS", "EW"] as const).map((p) => ({ p, g: allocateGreen({ ...base, mode: "adaptive" }, state.queues, p) }));

  return (
    <>
      <PageHeader title="Adaptive Signal Optimizer" description="Runs identical simulated demand through both controllers. Results are model estimates." />
      <div className="grid gap-6 lg:grid-cols-[320px_1fr]">
        <Panel title="Parameters">
          <div className="space-y-5">
            <div className="space-y-1">
              <Label>Demand scenario</Label>
              <Select value={preset} onValueChange={setPreset}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>{Object.keys(DEMAND_PRESETS).map((p) => <SelectItem key={p} value={p}>{p}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            {[
              ["Simulation length (min)", minutes, setMinutes, 5, 120],
              ["Minimum green (s)", minG, setMinG, 5, 40],
              ["Maximum green (s)", maxG, setMaxG, 20, 120],
              ["Fixed-time green (s)", fixedG, setFixedG, 10, 90],
            ].map(([label, v, set, lo, hi]) => (
              <div key={label as string} className="space-y-2">
                <div className="flex justify-between text-sm"><Label>{label as string}</Label><span className="num text-muted-foreground">{v as number}</span></div>
                <Slider min={lo as number} max={hi as number} step={1} value={[v as number]} onValueChange={([n]) => (set as (n: number) => void)(n ?? 0)} />
              </div>
            ))}
            <p className="text-xs text-muted-foreground">
              Safety constraints always applied: amber {config.amber}s, all-red {config.allRed}s, pedestrian minimum {config.pedCrossing}s, min ≤ green ≤ max.
            </p>
          </div>
        </Panel>
        <div className="space-y-6">
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <Stat label="Wait reduction" value={`${fmt(pct(result.adaptive.avgWait, result.fixed.avgWait), 1)}%`} tone="success" hint="Adaptive vs fixed" />
            <Stat label="Throughput" value={`${result.adaptive.throughput} / ${result.fixed.throughput}`} hint="Adaptive / fixed vehicles" />
            <Stat label="Fuel saved (est.)" value={`${fmt(result.fixed.fuelL - result.adaptive.fuelL, 2)} L`} tone="success" />
            <Stat label="CO₂ avoided (est.)" value={`${fmt(result.fixed.co2Kg - result.adaptive.co2Kg, 2)} kg`} tone="success" />
          </div>
          <Panel title="Fixed-time vs adaptive" subtitle={`${minutes} simulated minutes · ${preset}`}>
            <div className="h-72">
              <ResponsiveContainer>
                <BarChart data={chart}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                  <XAxis dataKey="metric" fontSize={12} />
                  <YAxis fontSize={12} />
                  <Tooltip />
                  <Legend />
                  <Bar dataKey="Fixed" fill="var(--chart-5)" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="Adaptive" fill="var(--chart-1)" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Panel>
          <Panel title="Live allocation for current simulator queues" subtitle="green = clamp(⌈max queue ÷ 0.5 veh/s⌉ + 2, max(min, ped), max)">
            <div className="grid gap-3 sm:grid-cols-2">
              {live.map(({ p, g }) => (
                <div key={p} className="rounded-lg border p-4">
                  <p className="text-xs text-muted-foreground">Phase {p} ({p === "NS" ? "north + south" : "east + west"})</p>
                  <p className="text-2xl font-bold text-navy num">{g}s green</p>
                  <p className="text-xs text-muted-foreground num">
                    queues: {DIRECTIONS.filter((d) => (p === "NS" ? d === "north" || d === "south" : d === "east" || d === "west")).map((d) => `${d} ${state.queues[d]}`).join(" · ")}
                  </p>
                </div>
              ))}
            </div>
          </Panel>
        </div>
      </div>
    </>
  );
}
