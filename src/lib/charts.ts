import type { Snapshot } from "@/lib/queries";

export function byHour(rows: Snapshot[]) {
  const map = new Map<string, { hour: string; volume: number; waitA: number[]; waitF: number[]; queue: number; eff: number[]; fuel: number; co2: number }>();
  for (const r of rows) {
    const d = new Date(r.recorded_at);
    const key = `${d.getMonth() + 1}/${d.getDate()} ${String(d.getHours()).padStart(2, "0")}:00`;
    const e = map.get(key) ?? { hour: key, volume: 0, waitA: [], waitF: [], queue: 0, eff: [], fuel: 0, co2: 0 };
    e.volume += r.vehicles_total;
    (r.mode === "adaptive" ? e.waitA : e.waitF).push(Number(r.avg_wait_s));
    e.queue += r.queue_north + r.queue_south + r.queue_east + r.queue_west;
    e.eff.push(Number(r.efficiency));
    e.fuel += Number(r.est_fuel_l);
    e.co2 += Number(r.est_co2_kg);
    map.set(key, e);
  }
  const avg = (a: number[]) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : null);
  return [...map.values()].map((e) => ({
    hour: e.hour,
    volume: e.volume,
    adaptiveWait: avg(e.waitA) !== null ? +avg(e.waitA)!.toFixed(1) : null,
    fixedWait: avg(e.waitF) !== null ? +avg(e.waitF)!.toFixed(1) : null,
    queue: e.queue,
    efficiency: +(avg(e.eff) ?? 0).toFixed(1),
    fuel: +e.fuel.toFixed(2),
    co2: +e.co2.toFixed(2),
  }));
}

export function modeSummary(rows: Snapshot[]) {
  const pick = (m: string) => rows.filter((r) => r.mode === m);
  const s = (rs: Snapshot[]) => ({
    n: rs.length,
    wait: rs.length ? rs.reduce((a, r) => a + Number(r.avg_wait_s), 0) / rs.length : 0,
    eff: rs.length ? rs.reduce((a, r) => a + Number(r.efficiency), 0) / rs.length : 0,
    fuel: rs.reduce((a, r) => a + Number(r.est_fuel_l), 0),
    co2: rs.reduce((a, r) => a + Number(r.est_co2_kg), 0),
    vehicles: rs.reduce((a, r) => a + r.vehicles_total, 0),
  });
  return { adaptive: s(pick("adaptive")), fixed: s(pick("fixed")) };
}

export function toCsv(rows: Record<string, unknown>[]) {
  if (!rows.length) return "";
  const cols = Object.keys(rows[0]!);
  const esc = (v: unknown) => {
    const s = v === null || v === undefined ? "" : String(v);
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return [cols.join(","), ...rows.map((r) => cols.map((c) => esc(r[c])).join(","))].join("\n");
}

export function downloadCsv(name: string, rows: Record<string, unknown>[]) {
  const blob = new Blob([toCsv(rows)], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  URL.revokeObjectURL(url);
}
