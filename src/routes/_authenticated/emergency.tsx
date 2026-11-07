import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Ambulance, Flame, ShieldAlert, Loader2, Siren } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/app-shell";
import { Panel, Stat, Loading, Empty, ErrorState, StatusBadge, fmt } from "@/components/kit";
import { IsometricBarChart } from "@/components/isometric-bar-chart";
import { supabase } from "@/integrations/supabase/client";
import { emergenciesQuery, intersectionsQuery } from "@/lib/queries";
import { useAuth } from "@/hooks/use-auth";
import { useSimulation } from "@/hooks/use-simulation";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { DIRECTIONS } from "@/lib/traffic/engine";

export const Route = createFileRoute("/_authenticated/emergency")({
  head: () => ({
    meta: [
      { title: "Emergency Priority – Smart Traffic Signal Optimizer" },
      { name: "description", content: "Request green-corridor priority for emergency vehicles." },
    ],
  }),
  component: EmergencyPage,
});

const TYPES = [
  { v: "ambulance", label: "Ambulance", icon: Ambulance },
  { v: "fire", label: "Fire", icon: Flame },
  { v: "police", label: "Police", icon: ShieldAlert },
] as const;

function EmergencyPage() {
  const { user, can } = useAuth();
  const sim = useSimulation();
  const qc = useQueryClient();
  const { data: intersections = [] } = useQuery(intersectionsQuery);
  const list = useQuery(emergenciesQuery);
  const [intersectionId, setIntersectionId] = useState<string>("");
  const [direction, setDirection] = useState<string>("");
  const [type, setType] = useState<string>("ambulance");
  const [priority, setPriority] = useState("high");
  const [notes, setNotes] = useState("");
  const canRequest = can("admin", "traffic_police", "ambulance");
  const canManage = can("admin", "traffic_police", "engineer");
  const requests = list.data ?? [];
  const statuses = ["pending", "active", "completed", "rejected", "cancelled"] as const;
  const statusCount = (status: string) =>
    requests.filter((request) => request.status === status).length;
  const byType = ["ambulance", "fire", "police"].map((vehicleType) => ({
    label: vehicleType[0]!.toUpperCase() + vehicleType.slice(1),
    value: requests.filter((request) => request.vehicle_type === vehicleType).length,
  }));
  const byStatus = statuses.map((status) => ({
    label: status[0]!.toUpperCase() + status.slice(1),
    value: statusCount(status),
  }));

  const submit = useMutation({
    mutationFn: async () => {
      if (!intersectionId) throw new Error("Select an intersection");
      if (!direction) throw new Error("Select approach direction");
      const { error } = await supabase.from("emergency_requests").insert({
        intersection_id: intersectionId,
        direction,
        vehicle_type: type,
        priority,
        notes: notes.trim().slice(0, 300),
        requested_by: user!.id,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Priority request sent. The controller will clear the corridor safely.");
      setNotes("");
      sim.selectIntersection(intersectionId);
      qc.invalidateQueries({ queryKey: ["emergencies"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const updateStatus = async (
    id: string,
    currentStatus: string,
    status: "rejected" | "cancelled",
  ) => {
    const { data, error } = await supabase
      .from("emergency_requests")
      .update({ status })
      .eq("id", id)
      .eq("status", currentStatus)
      .select("id")
      .maybeSingle();
    if (error) toast.error(error.message);
    else if (!data) toast.error("This request changed in another session. Refresh and try again.");
    else {
      toast.success(`Request ${status}`);
      qc.invalidateQueries({ queryKey: ["emergencies"] });
    }
  };
  const nameOf = (id: string) => intersections.find((i) => i.id === id)?.name ?? "—";

  return (
    <>
      <PageHeader
        title="Emergency Priority"
        description="Green-corridor requests for ambulance, fire and police. Processed by the simulated controller with amber and all-red safety."
      />
      <div className="mb-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
        <Stat
          label="Recent requests"
          value={fmt(requests.length)}
          hint="Latest 200 records maximum"
        />
        <Stat label="Pending" value={fmt(statusCount("pending"))} tone="warning" />
        <Stat label="Active" value={fmt(statusCount("active"))} tone="danger" />
        <Stat label="Completed" value={fmt(statusCount("completed"))} tone="success" />
        <Stat
          label="Critical priority"
          value={fmt(requests.filter((request) => request.priority === "critical").length)}
        />
      </div>
      <div className="grid gap-6 lg:grid-cols-[420px_1fr]">
        <Panel title="New priority request">
          {!canRequest ? (
            <p className="text-sm text-muted-foreground">
              Only Ambulance, Traffic Police and Admin accounts can raise requests.
            </p>
          ) : (
            <form
              className="space-y-4"
              onSubmit={(e) => {
                e.preventDefault();
                submit.mutate();
              }}
            >
              <div className="grid grid-cols-3 gap-2">
                {TYPES.map((t) => (
                  <button
                    type="button"
                    key={t.v}
                    onClick={() => setType(t.v)}
                    className={cn(
                      "flex flex-col items-center gap-1 rounded-lg border p-3 text-sm font-medium transition-colors",
                      type === t.v
                        ? "border-destructive bg-destructive/5 text-destructive"
                        : "hover:bg-muted",
                    )}
                  >
                    <t.icon className="h-6 w-6" />
                    {t.label}
                  </button>
                ))}
              </div>
              <div className="space-y-1">
                <Label>Intersection</Label>
                <Select value={intersectionId} onValueChange={setIntersectionId}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select intersection" />
                  </SelectTrigger>
                  <SelectContent>
                    {intersections.map((i) => (
                      <SelectItem key={i.id} value={i.id} disabled={i.status !== "online"}>
                        {i.code} · {i.name}
                        {i.status !== "online" ? ` (${i.status})` : ""}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <Label>Approaching from</Label>
                <div className="grid grid-cols-4 gap-2">
                  {DIRECTIONS.map((d) => (
                    <Button
                      key={d}
                      type="button"
                      variant={direction === d ? "default" : "outline"}
                      className="capitalize"
                      onClick={() => setDirection(d)}
                    >
                      {d}
                    </Button>
                  ))}
                </div>
              </div>
              <div className="space-y-1">
                <Label>Priority</Label>
                <Select value={priority} onValueChange={setPriority}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="critical">Critical — life threatening</SelectItem>
                    <SelectItem value="high">High</SelectItem>
                    <SelectItem value="medium">Medium</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <Label>Notes (optional)</Label>
                <Textarea
                  maxLength={300}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Unit ID, destination hospital…"
                />
              </div>
              <Button
                type="submit"
                size="lg"
                variant="destructive"
                className="w-full"
                disabled={submit.isPending}
              >
                {submit.isPending ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Siren className="h-4 w-4" />
                )}{" "}
                Request priority
              </Button>
            </form>
          )}
        </Panel>
        <Panel title="Event history" subtitle="Updates live">
          {list.isLoading ? (
            <Loading />
          ) : list.error ? (
            <ErrorState error={list.error} />
          ) : !list.data?.length ? (
            <Empty label="No emergency requests have been submitted." />
          ) : (
            <div className="space-y-2">
              {list.data.map((r) => (
                <div
                  key={r.id}
                  className="flex flex-wrap items-center gap-3 rounded-lg border p-3 text-sm"
                >
                  <StatusBadge status={r.status} />
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold capitalize text-navy">
                      {r.vehicle_type} · from {r.direction} · {r.priority}
                    </p>
                    <p className="truncate text-xs text-muted-foreground">
                      {nameOf(r.intersection_id)} · {new Date(r.created_at).toLocaleString()}
                      {r.notes ? ` · ${r.notes}` : ""}
                    </p>
                  </div>
                  {(r.status === "pending" || r.status === "active") &&
                    (canManage || r.requested_by === user?.id) && (
                      <div className="flex gap-2">
                        {canManage && r.status === "pending" && (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => updateStatus(r.id, r.status, "rejected")}
                          >
                            Reject
                          </Button>
                        )}
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => updateStatus(r.id, r.status, "cancelled")}
                        >
                          Cancel
                        </Button>
                      </div>
                    )}
                </div>
              ))}
            </div>
          )}
        </Panel>
      </div>
      <div className="mt-6 grid gap-6 xl:grid-cols-2">
        <Panel
          title="Requests by vehicle type"
          subtitle="Breakdown of up to 200 most recent requests"
        >
          {list.isLoading ? (
            <Loading />
          ) : list.error ? (
            <ErrorState error={list.error} />
          ) : requests.length === 0 ? (
            <Empty label="No request data to chart yet" />
          ) : (
            <div className="h-64 min-w-0">
              <IsometricBarChart
                data={byType}
                valueUnit="requests"
                ariaLabel="3D bar chart of emergency requests by vehicle type"
              />
            </div>
          )}
        </Panel>
        <Panel title="Request status" subtitle="Current status of the saved requests">
          {list.isLoading ? (
            <Loading />
          ) : list.error ? (
            <ErrorState error={list.error} />
          ) : requests.length === 0 ? (
            <Empty label="No request data to chart yet" />
          ) : (
            <div className="h-64 min-w-0">
              <IsometricBarChart
                data={byStatus}
                color="green"
                valueUnit="requests"
                ariaLabel="3D bar chart of emergency requests by status"
              />
            </div>
          )}
        </Panel>
      </div>
    </>
  );
}
