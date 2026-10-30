import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Download } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/app-shell";
import { Panel, Loading, ErrorState, Empty, fmt } from "@/components/kit";
import { emergenciesQuery, intersectionsQuery, snapshotsQuery } from "@/lib/queries";
import { downloadCsv, modeSummary } from "@/lib/charts";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

export const Route = createFileRoute("/_authenticated/reports")({
  head: () => ({ meta: [{ title: "Reports – Smart Traffic Signal Optimizer" }, { name: "description", content: "Performance summaries and CSV exports." }] }),
  component: Reports,
});

function Reports() {
  const [hours, setHours] = useState("24");
  const ints = useQuery(intersectionsQuery);
  const snaps = useQuery(snapshotsQuery(Number(hours)));
  const ems = useQuery(emergenciesQuery);
  const name = (id: string) => ints.data?.find((i) => i.id === id)?.code ?? id;
  const rows = snaps.data ?? [];
  const perInt = (ints.data ?? []).map((i) => ({ i, s: modeSummary(rows.filter((r) => r.intersection_id === i.id)) }));
  const stamp = new Date().toISOString().slice(0, 10);

  return (
    <>
      <PageHeader
        title="Reports"
        description="Summaries from persisted simulation snapshots and YOLO/OpenCV observations. Estimated fuel and CO₂ are clearly labeled."
        actions={
          <Select value={hours} onValueChange={setHours}>
            <SelectTrigger className="w-36"><SelectValue /></SelectTrigger>
            <SelectContent><SelectItem value="24">Last 24h</SelectItem><SelectItem value="168">Last 7 days</SelectItem><SelectItem value="720">Last 30 days</SelectItem></SelectContent>
          </Select>
        }
      />
      <div className="mb-6 flex flex-wrap gap-2">
        <Button
          disabled={!rows.length}
          onClick={() => downloadCsv(`smart-traffic-signal-optimizer-snapshots-${stamp}.csv`, rows.map((r) => ({ intersection: name(r.intersection_id), ...r })))}
        >
          <Download className="h-4 w-4" />Traffic snapshots CSV
        </Button>
        <Button
          variant="outline"
          disabled={!perInt.length}
          onClick={() =>
            downloadCsv(`smart-traffic-signal-optimizer-summary-${stamp}.csv`, perInt.map(({ i, s }) => ({
              code: i.code, name: i.name, status: i.status,
              adaptive_avg_wait_s: s.adaptive.wait.toFixed(1), fixed_avg_wait_s: s.fixed.wait.toFixed(1),
              adaptive_efficiency_pct: s.adaptive.eff.toFixed(1), fixed_efficiency_pct: s.fixed.eff.toFixed(1),
              vehicles: s.adaptive.vehicles + s.fixed.vehicles,
              est_fuel_l: (s.adaptive.fuel + s.fixed.fuel).toFixed(2), est_co2_kg: (s.adaptive.co2 + s.fixed.co2).toFixed(2),
            })))
          }
        >
          <Download className="h-4 w-4" />Performance summary CSV
        </Button>
        <Button variant="outline" disabled={!ems.data?.length} onClick={() => downloadCsv(`smart-traffic-signal-optimizer-emergencies-${stamp}.csv`, (ems.data ?? []).map((e) => ({ intersection: name(e.intersection_id), ...e })))}>
          <Download className="h-4 w-4" />Emergency requests CSV
        </Button>
        <Button
          variant="outline"
          onClick={async () => {
            const { data, error } = await supabase.from("signal_events").select("*").order("created_at", { ascending: false }).limit(1000);
            if (error) { toast.error(error.message); return; }
            if (!data.length) { toast.info("No events recorded"); return; }
            downloadCsv(`smart-traffic-signal-optimizer-signal-events-${stamp}.csv`, data.map((e) => ({ intersection: name(e.intersection_id), ...e })));
          }}
        >
          <Download className="h-4 w-4" />Signal events CSV
        </Button>
      </div>
      <Panel title="Performance summary by intersection">
        {snaps.isLoading ? <Loading /> : snaps.error ? <ErrorState error={snaps.error} /> : !rows.length ? <Empty label="No recorded data in this period" /> : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-left text-xs uppercase text-muted-foreground">
                <tr><th className="py-2">Intersection</th><th>Vehicles</th><th>Wait fixed</th><th>Wait adaptive</th><th>Reduction</th><th>Efficiency</th><th>Est. CO₂</th></tr>
              </thead>
              <tbody className="divide-y num">
                {perInt.map(({ i, s }) => {
                  const red = s.fixed.wait ? ((s.fixed.wait - s.adaptive.wait) / s.fixed.wait) * 100 : 0;
                  return (
                    <tr key={i.id}>
                      <td className="py-2.5 font-sans font-semibold text-navy">{i.code} <span className="font-normal text-muted-foreground">{i.name}</span></td>
                      <td>{fmt(s.adaptive.vehicles + s.fixed.vehicles)}</td>
                      <td>{s.fixed.n ? `${fmt(s.fixed.wait, 1)}s` : "—"}</td>
                      <td>{s.adaptive.n ? `${fmt(s.adaptive.wait, 1)}s` : "—"}</td>
                      <td className="text-success">{s.fixed.n && s.adaptive.n ? `${fmt(red, 1)}%` : "—"}</td>
                      <td>{s.adaptive.n ? `${fmt(s.adaptive.eff, 1)}%` : "—"}</td>
                      <td>{fmt(s.adaptive.co2 + s.fixed.co2, 1)} kg</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Panel>
    </>
  );
}
