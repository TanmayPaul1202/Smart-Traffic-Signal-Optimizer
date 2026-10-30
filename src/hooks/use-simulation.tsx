import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { intersectionsQuery, type Intersection } from "@/lib/queries";
import { useAuth } from "@/hooks/use-auth";
import {
  createState,
  DEMAND_PRESETS,
  metrics,
  requestPreemption,
  step,
  type Direction,
  type Mode,
  type SignalConfig,
  type SimState,
} from "@/lib/traffic/engine";

interface SimCtx {
  intersection: Intersection | null;
  intersections: Intersection[];
  selectIntersection: (id: string) => void;
  state: SimState;
  config: SignalConfig;
  mode: Mode;
  setMode: (m: Mode) => void;
  running: boolean;
  setRunning: (r: boolean) => void;
  speed: number;
  setSpeed: (n: number) => void;
  preset: string;
  setPreset: (p: string) => void;
  rates: Record<Direction, number>;
  addVehicles: (d: Direction, n: number) => void;
  applyDetectionCounts: (d: Direction, counts: Record<"car" | "motorcycle" | "bus" | "truck", number>) => Promise<void>;
  reset: () => void;
  recordSnapshot: () => Promise<boolean>;
}
const Ctx = createContext<SimCtx | null>(null);

function cfgFrom(i: Intersection | null, mode: Mode): SignalConfig {
  return {
    mode,
    minGreen: i?.min_green ?? 10,
    maxGreen: i?.max_green ?? 60,
    fixedGreen: i?.fixed_green ?? 30,
    amber: i?.amber ?? 3,
    allRed: i?.all_red ?? 2,
    pedCrossing: i?.ped_crossing ?? 7,
  };
}

export function SimulationProvider({ children }: { children: ReactNode }) {
  const { user, can } = useAuth();
  const qc = useQueryClient();
  const { data: intersections = [] } = useQuery(intersectionsQuery);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const intersection = useMemo(
    () => intersections.find((i) => i.id === selectedId) ?? intersections.find((i) => i.status === "online") ?? null,
    [intersections, selectedId],
  );
  const [mode, setModeState] = useState<Mode>("adaptive");
  const config = useMemo(() => cfgFrom(intersection, mode), [intersection, mode]);
  const [state, setState] = useState<SimState>(() => createState(cfgFrom(null, "adaptive")));
  const [running, setRunning] = useState(true);
  const [speed, setSpeed] = useState(1);
  const [preset, setPreset] = useState("Morning peak (N-S heavy)");
  const rates = (DEMAND_PRESETS[preset] ?? DEMAND_PRESETS["Off-peak"])!;
  const stateRef = useRef(state);
  stateRef.current = state;
  const lastRecorded = useRef(0);

  useEffect(() => {
    if (intersection) setModeState((intersection.mode as Mode) ?? "adaptive");
  }, [intersection?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const reset = useCallback(() => {
    setState(createState(config, Math.floor(Math.random() * 1e9)));
    lastRecorded.current = 0;
  }, [config]);

  useEffect(() => {
    reset();
  }, [intersection?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const logEvent = useCallback(
    async (event_type: string, detail: string, direction?: string) => {
      if (!user || !intersection) return;
      await supabase.from("signal_events").insert({ intersection_id: intersection.id, event_type, detail, direction: direction ?? null, created_by: user.id });
      qc.invalidateQueries({ queryKey: ["events"] });
    },
    [user, intersection, qc],
  );

  const setMode = useCallback(
    (m: Mode) => {
      setModeState(m);
      logEvent("mode_change", `Simulator switched to ${m} mode`);
    },
    [logEvent],
  );

  const recordSnapshot = useCallback(async () => {
    if (!user || !intersection) {
      toast.error("Sign in and select an intersection before recording a snapshot.");
      return false;
    }
    const s = stateRef.current;
    const m = metrics(s);
    const { error } = await supabase.from("traffic_snapshots").insert({
      intersection_id: intersection.id,
      mode,
      source: "simulation",
      vehicles_total: m.vehiclesTotal,
      queue_north: s.queues.north,
      queue_south: s.queues.south,
      queue_east: s.queues.east,
      queue_west: s.queues.west,
      avg_wait_s: Number(m.avgWait.toFixed(1)),
      throughput: m.throughput,
      efficiency: Number(m.efficiency.toFixed(1)),
      est_fuel_l: Number(m.fuelL.toFixed(3)),
      est_co2_kg: Number(m.co2Kg.toFixed(3)),
      created_by: user.id,
    });
    if (error) {
      toast.error(`Snapshot not saved: ${error.message}`);
      return false;
    }
    qc.invalidateQueries({ queryKey: ["snapshots"] });
    return true;
  }, [user, intersection, mode, qc]);

  // Tick loop
  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => {
      setState((s) => {
        let n = s;
        for (let i = 0; i < speed; i++) n = step(n, config, rates);
        return n;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [running, speed, config, rates]);

  // Periodic recording (every 120 simulated seconds)
  useEffect(() => {
    if (running && state.t - lastRecorded.current >= 120) {
      lastRecorded.current = state.t;
      recordSnapshot();
    }
  }, [state.t, running, recordSnapshot]);

  // Emergency completion tracking
  const activeEmergency = useRef<string | null>(null);
  useEffect(() => {
    const em = state.emergency;
    if (em) activeEmergency.current = em.id;
    else if (activeEmergency.current) {
      const id = activeEmergency.current;
      activeEmergency.current = null;
      supabase
        .from("emergency_requests")
        .update({ status: "completed", completed_at: new Date().toISOString() })
        .eq("id", id)
        .eq("status", "active")
        .select("id")
        .maybeSingle()
        .then(({ data, error }) => {
          if (error) {
            toast.error("Could not complete emergency request: " + error.message);
            return;
          }
          if (!data) return; // It may have been cancelled or handled in another session.
          qc.invalidateQueries({ queryKey: ["emergencies"] });
          logEvent("emergency_cleared", "Emergency corridor released; normal operation resumed");
          toast.success("Emergency passage complete — signals restored");
        });
    }
  }, [state.emergency, qc, logEvent]);

  // Realtime: pick up pending emergency requests for the active intersection
  const processPending = useCallback(async () => {
    // Ambulance users can submit requests, but only authorized controllers may
    // claim a request and control the simulated signals.
    if (!intersection || !user || !can("admin", "traffic_police", "engineer")) return;
    if (stateRef.current.emergency) return;
    const { data } = await supabase
      .from("emergency_requests")
      .select("*")
      .eq("intersection_id", intersection.id)
      .eq("status", "pending")
      .order("created_at")
      .limit(1);
    const req = data?.[0];
    if (!req) return;
    const { data: claimed } = await supabase
      .from("emergency_requests")
      .update({ status: "active", processed_at: new Date().toISOString() })
      .eq("id", req.id)
      .eq("status", "pending")
      .select();
    if (!claimed?.length) return;
    setState((s) => requestPreemption(s, req.id, req.direction as Direction));
    logEvent("emergency_preempt", `${req.vehicle_type} priority (${req.priority}) approaching from ${req.direction}`, req.direction);
    toast.warning(`Emergency ${req.vehicle_type} from ${req.direction} — clearing corridor safely`);
    qc.invalidateQueries({ queryKey: ["emergencies"] });
  }, [intersection, user, can, logEvent, qc]);

  useEffect(() => {
    processPending();
    const ch = supabase
      .channel(`emergency-${Math.random().toString(36).slice(2)}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "emergency_requests" }, (payload) => {
        const changed = payload.new as { id?: string; status?: string };
        if (changed.status === "cancelled" && changed.id && stateRef.current.emergency?.id === changed.id) {
          setState((current) => current.emergency?.id === changed.id ? { ...current, emergency: null } : current);
          toast.info("Emergency request cancelled; the simulated controller will finish its safe signal transition.");
        }
        qc.invalidateQueries({ queryKey: ["emergencies"] });
        processPending();
      })
      .subscribe();
    return () => {
      supabase.removeChannel(ch);
    };
  }, [processPending, qc]);

  const addVehicles = (d: Direction, n: number) =>
    setState((s) => ({ ...s, queues: { ...s.queues, [d]: s.queues[d] + n }, arrived: s.arrived + n, byClass: { ...s.byClass, car: s.byClass.car + n } }));

  const applyDetectionCounts = useCallback(async (d: Direction, counts: Record<"car" | "motorcycle" | "bus" | "truck", number>) => {
    const observed = Object.values(counts).reduce((total, count) => total + count, 0);
    if (!observed) return;
    if (!user || !intersection) throw new Error("Select an online intersection and sign in before applying a detection result");
    const current = stateRef.current;
    const queues = { ...current.queues, [d]: current.queues[d] + observed };
    const nextState = { ...current, queues, arrived: current.arrived + observed };
    const resultMetrics = metrics(nextState);
    const { error } = await supabase.from("traffic_snapshots").insert({
      intersection_id: intersection.id,
      mode,
      source: "ai_detection",
      vehicles_total: observed,
      queue_north: queues.north,
      queue_south: queues.south,
      queue_east: queues.east,
      queue_west: queues.west,
      avg_wait_s: Number(resultMetrics.avgWait.toFixed(1)),
      throughput: current.departed,
      efficiency: Number(resultMetrics.efficiency.toFixed(1)),
      est_fuel_l: Number(resultMetrics.fuelL.toFixed(3)),
      est_co2_kg: Number(resultMetrics.co2Kg.toFixed(3)),
      created_by: user.id,
    });
    if (error) throw error;
    setState((s) => ({
      ...s,
      queues: { ...s.queues, [d]: s.queues[d] + observed },
      arrived: s.arrived + observed,
      byClass: {
        ...s.byClass,
        car: s.byClass.car + counts.car,
        motorcycle: s.byClass.motorcycle + counts.motorcycle,
        bus: s.byClass.bus + counts.bus,
        truck: s.byClass.truck + counts.truck,
      },
      log: [...s.log, { t: s.t, type: "vision_observation", detail: `${observed} observed vehicles added to simulated ${d} queue`, direction: d }].slice(-200),
    }));
    await logEvent("vision_observation", `${observed} YOLO/OpenCV detections added to simulated ${d} approach`, d);
    await qc.invalidateQueries({ queryKey: ["snapshots"] });
  }, [user, intersection, mode, logEvent, qc]);

  const value: SimCtx = {
    intersection,
    intersections,
    selectIntersection: setSelectedId,
    state,
    config,
    mode,
    setMode,
    running,
    setRunning,
    speed,
    setSpeed,
    preset,
    setPreset,
    rates,
    addVehicles,
    applyDetectionCounts,
    reset,
    recordSnapshot,
  };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useSimulation() {
  const c = useContext(Ctx);
  if (!c) throw new Error("useSimulation must be used inside SimulationProvider");
  return c;
}
