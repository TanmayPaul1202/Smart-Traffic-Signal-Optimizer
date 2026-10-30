import { cn } from "@/lib/utils";
import { lightFor, type Direction, type SimState } from "@/lib/traffic/engine";

function SignalHead({ light }: { light: "green" | "amber" | "red" }) {
  const lamp = (on: boolean, cls: string) => <span className={cn("h-3 w-3 rounded-full", on ? cn(cls, "signal-glow") : "bg-signal-off")} />;
  return (
    <div className="flex flex-col gap-1 rounded-md bg-[#0b1220] p-1 ring-1 ring-white/10">
      {lamp(light === "red", "bg-signal-red text-signal-red")}
      {lamp(light === "amber", "bg-signal-amber text-signal-amber")}
      {lamp(light === "green", "bg-signal-green text-signal-green")}
    </div>
  );
}

function Queue({ n, vertical, reverse }: { n: number; vertical: boolean; reverse?: boolean }) {
  const shown = Math.min(n, 14);
  return (
    <div className={cn("flex gap-1", vertical ? "flex-col" : "flex-row", reverse && (vertical ? "flex-col-reverse" : "flex-row-reverse"))}>
      {Array.from({ length: shown }).map((_, i) => (
        <span key={i} className={cn("rounded-sm bg-primary/90", vertical ? "h-3 w-5" : "h-5 w-3")} />
      ))}
      {n > shown && <span className="text-[10px] font-semibold text-road-line num">+{n - shown}</span>}
    </div>
  );
}

export function IntersectionView({ state, emergencyDir }: { state: SimState; emergencyDir?: Direction | null | undefined }) {
  const L = (d: Direction) => { const l = lightFor(state, d); return l === "allred" ? "red" : l; };
  const tag = (d: Direction) => (
    <div className={cn("rounded-md bg-card/95 px-2 py-1 text-center text-[11px] font-semibold shadow-card", emergencyDir === d && "ring-2 ring-destructive")}>
      <div className="uppercase text-muted-foreground">{d}</div>
      <div className="text-navy num">{state.queues[d]} veh</div>
    </div>
  );
  return (
    <div className="relative mx-auto aspect-square w-full max-w-[520px] overflow-hidden rounded-xl bg-success/15">
      {/* roads */}
      <div className="absolute inset-y-0 left-1/2 w-[30%] -translate-x-1/2 bg-road" />
      <div className="absolute inset-x-0 top-1/2 h-[30%] -translate-y-1/2 bg-road" />
      {/* lane markings */}
      <div className="absolute left-1/2 top-0 h-[35%] w-0.5 -translate-x-1/2 border-l-2 border-dashed border-road-line/70" />
      <div className="absolute bottom-0 left-1/2 h-[35%] w-0.5 -translate-x-1/2 border-l-2 border-dashed border-road-line/70" />
      <div className="absolute left-0 top-1/2 h-0.5 w-[35%] -translate-y-1/2 border-t-2 border-dashed border-road-line/70" />
      <div className="absolute right-0 top-1/2 h-0.5 w-[35%] -translate-y-1/2 border-t-2 border-dashed border-road-line/70" />
      {/* box */}
      <div className="absolute left-1/2 top-1/2 flex h-[30%] w-[30%] -translate-x-1/2 -translate-y-1/2 flex-col items-center justify-center bg-road text-road-line">
        <span className="text-[10px] uppercase tracking-wider opacity-70">{state.light === "allred" ? "all-red" : `${state.phase} ${state.light}`}</span>
        <span className="text-3xl font-bold num">{Math.max(0, state.remaining)}</span>
      </div>
      {/* queues */}
      <div className="absolute left-[38%] top-2 flex h-[33%] flex-col justify-end"><Queue n={state.queues.north} vertical reverse /></div>
      <div className="absolute bottom-2 right-[38%] flex h-[33%] flex-col justify-start"><Queue n={state.queues.south} vertical /></div>
      <div className="absolute right-2 top-[38%] flex w-[33%] justify-start"><Queue n={state.queues.east} vertical={false} /></div>
      <div className="absolute bottom-[38%] left-2 flex w-[33%] justify-end"><Queue n={state.queues.west} vertical={false} reverse /></div>
      {/* signals */}
      <div className="absolute left-[24%] top-[22%]"><SignalHead light={L("north")} /></div>
      <div className="absolute bottom-[22%] right-[24%]"><SignalHead light={L("south")} /></div>
      <div className="absolute right-[22%] top-[24%]"><SignalHead light={L("east")} /></div>
      <div className="absolute bottom-[24%] left-[22%]"><SignalHead light={L("west")} /></div>
      {/* labels */}
      <div className="absolute left-2 top-2">{tag("north")}</div>
      <div className="absolute bottom-2 right-2">{tag("south")}</div>
      <div className="absolute right-2 top-2">{tag("east")}</div>
      <div className="absolute bottom-2 left-2">{tag("west")}</div>
    </div>
  );
}
