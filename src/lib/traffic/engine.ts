// Pure traffic simulation + adaptive signal optimizer. All outputs are SIMULATED.
export type Direction = "north" | "south" | "east" | "west";
export const DIRECTIONS: Direction[] = ["north", "south", "east", "west"];
export type PhaseId = "NS" | "EW";
export type LightState = "green" | "amber" | "allred";
export type Mode = "adaptive" | "fixed";
export type VehicleClass = "car" | "motorcycle" | "bus" | "truck";

export const PHASE_DIRS: Record<PhaseId, Direction[]> = {
  NS: ["north", "south"],
  EW: ["east", "west"],
};
export const phaseOf = (d: Direction): PhaseId => (d === "north" || d === "south" ? "NS" : "EW");

export interface SignalConfig {
  mode: Mode;
  minGreen: number;
  maxGreen: number;
  fixedGreen: number;
  amber: number;
  allRed: number;
  pedCrossing: number;
}

export interface EmergencyState {
  id: string;
  direction: Direction;
  holdRemaining: number; // seconds of guaranteed green once served
  served: boolean;
}

export interface SimState {
  t: number;
  phase: PhaseId;
  light: LightState;
  remaining: number;
  greenElapsed: number;
  greenAllocated: number;
  nextPhase: PhaseId;
  queues: Record<Direction, number>;
  discharge: Record<Direction, number>; // fractional accumulator
  arrived: number;
  departed: number;
  waitVehSeconds: number;
  fuelL: number;
  byClass: Record<VehicleClass, number>;
  emergency: EmergencyState | null;
  log: { t: number; type: string; detail: string; direction?: Direction | undefined }[];
  seed: number;
}

export const SATURATION_FLOW = 0.5; // veh/s per approach lane group while green
export const IDLE_FUEL_L_PER_S = 0.00028; // ~1 L/hour idling estimate per vehicle
export const CO2_KG_PER_L = 2.31; // petrol estimate
export const EMERGENCY_HOLD_S = 20;

export function clamp(v: number, lo: number, hi: number) {
  return Math.max(lo, Math.min(hi, v));
}

/** Adaptive green allocation: enough time to discharge the heaviest queue of the phase,
 *  bounded by min/max green and never shorter than the pedestrian crossing time. */
export function allocateGreen(cfg: SignalConfig, queues: Record<Direction, number>, phase: PhaseId): number {
  const floor = Math.max(cfg.minGreen, cfg.pedCrossing);
  if (cfg.mode === "fixed") return Math.max(cfg.fixedGreen, cfg.pedCrossing);
  const demand = Math.max(...PHASE_DIRS[phase].map((d) => queues[d]));
  const needed = Math.ceil(demand / SATURATION_FLOW) + 2;
  return clamp(needed, floor, Math.max(floor, cfg.maxGreen));
}

export function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function createState(cfg: SignalConfig, seed = 42, initialQueues?: Partial<Record<Direction, number>>): SimState {
  const queues = { north: 6, south: 4, east: 3, west: 2, ...initialQueues };
  const s: SimState = {
    t: 0,
    phase: "NS",
    light: "green",
    remaining: 0,
    greenElapsed: 0,
    greenAllocated: 0,
    nextPhase: "EW",
    queues,
    discharge: { north: 0, south: 0, east: 0, west: 0 },
    arrived: 0,
    departed: 0,
    waitVehSeconds: 0,
    fuelL: 0,
    byClass: { car: 0, motorcycle: 0, bus: 0, truck: 0 },
    emergency: null,
    log: [],
    seed,
  };
  s.greenAllocated = allocateGreen(cfg, queues, "NS");
  s.remaining = s.greenAllocated;
  return s;
}

function pickClass(r: number): VehicleClass {
  if (r < 0.58) return "car";
  if (r < 0.84) return "motorcycle";
  if (r < 0.92) return "bus";
  return "truck";
}

/** Request emergency preemption. Safety is enforced inside step(): the current green is
 *  never cut before pedestrians clear, and amber + all-red are never skipped. */
export function requestPreemption(s: SimState, id: string, direction: Direction): SimState {
  return {
    ...s,
    emergency: { id, direction, holdRemaining: EMERGENCY_HOLD_S, served: false },
    log: [...s.log, { t: s.t, type: "emergency_received", detail: `Preemption requested for ${direction}`, direction }].slice(-200),
  };
}

/** Advance simulation by one second. `arrivalRates` are vehicles per second per approach. */
export function step(prev: SimState, cfg: SignalConfig, arrivalRates: Record<Direction, number>): SimState {
  const s: SimState = {
    ...prev,
    queues: { ...prev.queues },
    discharge: { ...prev.discharge },
    byClass: { ...prev.byClass },
    emergency: prev.emergency ? { ...prev.emergency } : null,
    log: prev.log,
  };
  const rng = mulberry32(prev.seed);
  s.seed = Math.floor(rng() * 4294967296);
  const log = (type: string, detail: string, direction?: Direction) => {
    s.log = [...s.log, { t: s.t, type, detail, direction }].slice(-200);
  };

  // Arrivals
  for (const d of DIRECTIONS) {
    let lambda = arrivalRates[d];
    while (lambda > 0) {
      const p = Math.min(1, lambda);
      if (rng() < p) {
        s.queues[d] += 1;
        s.arrived += 1;
        s.byClass[pickClass(rng())] += 1;
      }
      lambda -= 1;
    }
  }

  // Departures during green
  if (s.light === "green") {
    for (const d of PHASE_DIRS[s.phase]) {
      s.discharge[d] += SATURATION_FLOW;
      const out = Math.min(s.queues[d], Math.floor(s.discharge[d]));
      s.discharge[d] -= Math.floor(s.discharge[d]);
      s.queues[d] -= out;
      s.departed += out;
    }
  }

  // Delay & estimated idle fuel
  const queued = DIRECTIONS.reduce((a, d) => a + s.queues[d], 0);
  s.waitVehSeconds += queued;
  s.fuelL += queued * IDLE_FUEL_L_PER_S;

  // Signal controller
  s.t += 1;
  s.remaining -= 1;
  if (s.light === "green") s.greenElapsed += 1;

  const em = s.emergency;
  if (em && s.light === "green") {
    const targetPhase = phaseOf(em.direction);
    if (s.phase === targetPhase) {
      if (!em.served) {
        em.served = true;
        s.remaining = Math.max(s.remaining, em.holdRemaining);
        log("emergency_green", `Green held for emergency vehicle (${em.direction})`, em.direction);
      } else {
        em.holdRemaining -= 1;
        if (em.holdRemaining <= 0) {
          log("emergency_cleared", `Emergency passage complete (${em.direction})`, em.direction);
          s.emergency = null;
        } else {
          s.remaining = Math.max(s.remaining, 1);
        }
      }
    } else if (s.greenElapsed >= cfg.pedCrossing && s.remaining > 0) {
      // Safe to terminate current green: pedestrians have cleared
      s.remaining = 0;
      s.nextPhase = targetPhase;
      log("emergency_preempt", `Terminating ${s.phase} green early for ${em.direction} emergency`, em.direction);
    } else {
      s.nextPhase = targetPhase;
    }
  }

  if (s.light === "green" && cfg.mode === "adaptive" && !s.emergency && s.greenElapsed >= Math.max(cfg.minGreen, cfg.pedCrossing)) {
    // Gap-out: end green early once the served approaches are empty
    const served = PHASE_DIRS[s.phase].reduce((a, d) => a + s.queues[d], 0);
    if (served === 0 && s.remaining > 0) {
      s.remaining = 0;
      log("gap_out", `${s.phase} green ended early (queue cleared)`);
    }
  }

  if (s.remaining <= 0) {
    if (s.light === "green") {
      s.light = "amber";
      s.remaining = cfg.amber;
      log("amber", `${s.phase} amber`);
    } else if (s.light === "amber") {
      s.light = "allred";
      s.remaining = cfg.allRed;
      log("all_red", "All-red clearance");
    } else {
      const next = s.emergency ? phaseOf(s.emergency.direction) : s.phase === "NS" ? "EW" : "NS";
      s.phase = next;
      s.light = "green";
      s.greenElapsed = 0;
      s.greenAllocated = allocateGreen(cfg, s.queues, next);
      s.remaining = s.greenAllocated;
      s.nextPhase = next === "NS" ? "EW" : "NS";
      log("green", `${next} green for ${s.greenAllocated}s (${cfg.mode})`);
    }
  }
  return s;
}

export function lightFor(s: SimState, d: Direction): LightState | "red" {
  if (phaseOf(d) !== s.phase) return "red";
  return s.light === "allred" ? "red" : (s.light as "green" | "amber");
}

export interface Metrics {
  vehiclesTotal: number;
  avgWait: number;
  throughput: number;
  efficiency: number;
  queueTotal: number;
  fuelL: number;
  co2Kg: number;
}

export function metrics(s: SimState): Metrics {
  const queueTotal = DIRECTIONS.reduce((a, d) => a + s.queues[d], 0);
  const served = s.departed + queueTotal;
  return {
    vehiclesTotal: s.arrived,
    avgWait: served > 0 ? s.waitVehSeconds / served : 0,
    throughput: s.departed,
    efficiency: s.arrived > 0 ? Math.min(100, (s.departed / s.arrived) * 100) : 100,
    queueTotal,
    fuelL: s.fuelL,
    co2Kg: s.fuelL * CO2_KG_PER_L,
  };
}

/** Run identical demand through both controllers for comparison. */
export function compareModes(
  base: Omit<SignalConfig, "mode">,
  rates: Record<Direction, number>,
  seconds: number,
  seed = 7,
): { adaptive: Metrics; fixed: Metrics } {
  const run = (mode: Mode) => {
    const cfg = { ...base, mode };
    let s = createState(cfg, seed);
    for (let i = 0; i < seconds; i++) s = step(s, cfg, rates);
    return metrics(s);
  };
  return { adaptive: run("adaptive"), fixed: run("fixed") };
}

export const DEMAND_PRESETS: Record<string, Record<Direction, number>> = {
  "Off-peak": { north: 0.12, south: 0.1, east: 0.08, west: 0.07 },
  "Morning peak (N-S heavy)": { north: 0.38, south: 0.3, east: 0.12, west: 0.1 },
  "Evening peak (E-W heavy)": { north: 0.12, south: 0.14, east: 0.36, west: 0.32 },
  "Saturated": { north: 0.42, south: 0.4, east: 0.4, west: 0.38 },
};
