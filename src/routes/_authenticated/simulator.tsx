import { createFileRoute } from "@tanstack/react-router";
import { Pause, Play, RotateCcw, Plus, Save } from "lucide-react";
import { PageHeader } from "@/components/app-shell";
import { Panel, Stat, fmt } from "@/components/kit";
import { IntersectionView } from "@/components/intersection-view";
import { useSimulation } from "@/hooks/use-simulation";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { DEMAND_PRESETS, DIRECTIONS, metrics, type Mode } from "@/lib/traffic/engine";
import { toast } from "sonner";

export const Route = createFileRoute("/_authenticated/simulator")({
  head: () => ({ meta: [{ title: "Live Intersection Simulator – Smart Traffic Signal Optimizer" }, { name: "description", content: "Four-way intersection simulation with adaptive signals." }] }),
  component: SimulatorPage,
});

export function IntersectionPicker() {
  const { intersections, intersection, selectIntersection } = useSimulation();
  return (
    <Select value={intersection?.id ?? ""} onValueChange={selectIntersection}>
      <SelectTrigger className="w-64"><SelectValue placeholder="Select intersection" /></SelectTrigger>
      <SelectContent>
        {intersections.map((i) => (
          <SelectItem key={i.id} value={i.id} disabled={i.status !== "online"}>
            {i.code} · {i.name} {i.status !== "online" ? `(${i.status})` : ""}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

function SimulatorPage() {
  const sim = useSimulation();
  const { state, config } = sim;
  const m = metrics(state);
  return (
    <>
      <PageHeader
        title="Live Intersection Simulator"
        description="Simulated vehicle arrivals and departures. Values are model outputs, not real-world measurements."
        actions={
          <>
            <IntersectionPicker />
            <Button variant="outline" onClick={() => sim.setRunning(!sim.running)}>
              {sim.running ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
              {sim.running ? "Pause" : "Run"}
            </Button>
            <Button variant="outline" onClick={sim.reset}><RotateCcw className="h-4 w-4" />Reset</Button>
            <Button
              onClick={async () => {
                await sim.recordSnapshot();
                toast.success("Snapshot recorded");
              }}
            >
              <Save className="h-4 w-4" />Record snapshot
            </Button>
          </>
        }
      />
      <div className="grid gap-6 xl:grid-cols-[1fr_360px]">
        <Panel title={sim.intersection ? `${sim.intersection.code} · ${sim.intersection.name}` : "Intersection"} subtitle={`Mode: ${sim.mode} · Phase ${state.phase} · ${state.light}`}>
          <IntersectionView state={state} emergencyDir={state.emergency?.direction} />
          {state.emergency && (
            <div className="mt-4 rounded-md border border-destructive/40 bg-destructive/5 p-3 text-sm text-destructive">
              Emergency preemption active for <b className="capitalize">{state.emergency.direction}</b> approach
              {state.emergency.served ? ` — holding green (${state.emergency.holdRemaining}s left)` : " — completing safe amber / all-red transition"}
            </div>
          )}
        </Panel>
        <div className="space-y-6">
          <Panel title="Controls">
            <div className="space-y-4">
              <div>
                <p className="mb-1 text-xs font-medium text-muted-foreground">Signal mode</p>
                <Tabs value={sim.mode} onValueChange={(v) => sim.setMode(v as Mode)}>
                  <TabsList className="grid w-full grid-cols-2">
                    <TabsTrigger value="adaptive">Adaptive</TabsTrigger>
                    <TabsTrigger value="fixed">Fixed-time</TabsTrigger>
                  </TabsList>
                </Tabs>
              </div>
              <div>
                <p className="mb-1 text-xs font-medium text-muted-foreground">Demand scenario</p>
                <Select value={sim.preset} onValueChange={sim.setPreset}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>{Object.keys(DEMAND_PRESETS).map((p) => <SelectItem key={p} value={p}>{p}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div>
                <p className="mb-1 text-xs font-medium text-muted-foreground">Speed</p>
                <Tabs value={String(sim.speed)} onValueChange={(v) => sim.setSpeed(Number(v))}>
                  <TabsList className="grid w-full grid-cols-4">
                    {[1, 2, 5, 10].map((s) => <TabsTrigger key={s} value={String(s)}>{s}×</TabsTrigger>)}
                  </TabsList>
                </Tabs>
              </div>
              <div>
                <p className="mb-1 text-xs font-medium text-muted-foreground">Inject vehicles (+5)</p>
                <div className="grid grid-cols-4 gap-2">
                  {DIRECTIONS.map((d) => (
                    <Button key={d} size="sm" variant="secondary" className="capitalize" onClick={() => sim.addVehicles(d, 5)}>
                      <Plus className="h-3 w-3" />{d[0]!.toUpperCase()}
                    </Button>
                  ))}
                </div>
              </div>
              <p className="text-xs text-muted-foreground num">
                min {config.minGreen}s · max {config.maxGreen}s · fixed {config.fixedGreen}s · amber {config.amber}s · all-red {config.allRed}s · ped {config.pedCrossing}s
              </p>
            </div>
          </Panel>
          <div className="grid grid-cols-2 gap-3">
            <Stat label="Arrived" value={fmt(m.vehiclesTotal)} />
            <Stat label="Departed" value={fmt(m.throughput)} />
            <Stat label="Avg wait" value={`${fmt(m.avgWait, 1)}s`} />
            <Stat label="Queue" value={fmt(m.queueTotal)} />
            <Stat label="Est. fuel" value={`${fmt(m.fuelL, 2)} L`} hint="Idle estimate" />
            <Stat label="Est. CO₂" value={`${fmt(m.co2Kg, 2)} kg`} hint="Estimate" />
          </div>
          <Panel title="Vehicle mix (simulated)">
            <div className="grid grid-cols-4 gap-2 text-center text-xs">
              {Object.entries(state.byClass).map(([k, v]) => (
                <div key={k}><p className="text-lg font-bold text-navy num">{v}</p><p className="capitalize text-muted-foreground">{k}</p></div>
              ))}
            </div>
          </Panel>
        </div>
      </div>
      <Panel title="Controller log" subtitle="Most recent signal decisions" className="mt-6">
        <div className="max-h-64 space-y-1 overflow-auto text-xs">
          {[...state.log].reverse().slice(0, 40).map((e, i) => (
            <div key={i} className="flex gap-3 border-b py-1 last:border-0">
              <span className="w-14 text-muted-foreground num">t={e.t}</span>
              <span className="w-36 font-semibold text-navy">{e.type}</span>
              <span className="text-muted-foreground">{e.detail}</span>
            </div>
          ))}
        </div>
      </Panel>
    </>
  );
}
