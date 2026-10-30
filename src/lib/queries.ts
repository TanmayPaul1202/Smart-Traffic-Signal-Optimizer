import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";

export type Intersection = Tables<"intersections">;
export type Snapshot = Tables<"traffic_snapshots">;
export type SignalEvent = Tables<"signal_events">;
export type EmergencyRequest = Tables<"emergency_requests">;

export const intersectionsQuery = queryOptions({
  queryKey: ["intersections"],
  queryFn: async () => {
    const { data, error } = await supabase.from("intersections").select("*").order("code");
    if (error) throw error;
    return data;
  },
});

export const snapshotsQuery = (hours: number, intersectionId?: string) =>
  queryOptions({
    queryKey: ["snapshots", hours, intersectionId ?? "all"],
    queryFn: async () => {
      let q = supabase
        .from("traffic_snapshots")
        .select("*")
        .gte("recorded_at", new Date(Date.now() - hours * 3600_000).toISOString())
        .order("recorded_at", { ascending: true })
        .limit(1000);
      if (intersectionId) q = q.eq("intersection_id", intersectionId);
      const { data, error } = await q;
      if (error) throw error;
      return data;
    },
  });

export const eventsQuery = (intersectionId?: string, limit = 50) =>
  queryOptions({
    queryKey: ["events", intersectionId ?? "all", limit],
    queryFn: async () => {
      let q = supabase.from("signal_events").select("*").order("created_at", { ascending: false }).limit(limit);
      if (intersectionId) q = q.eq("intersection_id", intersectionId);
      const { data, error } = await q;
      if (error) throw error;
      return data;
    },
  });

export const emergenciesQuery = queryOptions({
  queryKey: ["emergencies"],
  queryFn: async () => {
    const { data, error } = await supabase.from("emergency_requests").select("*").order("created_at", { ascending: false }).limit(200);
    if (error) throw error;
    return data;
  },
});
