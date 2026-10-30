import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus, Search } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/app-shell";
import { Panel, Loading, ErrorState, Empty, StatusBadge } from "@/components/kit";
import { intersectionsQuery } from "@/lib/queries";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

export const Route = createFileRoute("/_authenticated/intersections/")({
  head: () => ({ meta: [{ title: "Intersections – Smart Traffic Signal Optimizer" }, { name: "description", content: "Manage monitored intersections." }] }),
  component: List,
});

function List() {
  const q = useQuery(intersectionsQuery);
  const { can } = useAuth();
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("all");
  const rows = (q.data ?? []).filter(
    (i) => (status === "all" || i.status === status) && `${i.code} ${i.name} ${i.zone}`.toLowerCase().includes(search.toLowerCase()),
  );
  return (
    <>
      <PageHeader title="Intersections" description="Listing, signal status and configuration." actions={can("admin", "engineer") && <CreateDialog />} />
      <Panel>
        <div className="mb-4 flex flex-wrap gap-2">
          <div className="relative flex-1">
            <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input className="pl-8" placeholder="Search code, name, zone" value={search} onChange={(e) => setSearch(e.target.value)} />
          </div>
          <Select value={status} onValueChange={setStatus}>
            <SelectTrigger className="w-40"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All statuses</SelectItem>
              <SelectItem value="online">Online</SelectItem>
              <SelectItem value="maintenance">Maintenance</SelectItem>
              <SelectItem value="offline">Offline</SelectItem>
            </SelectContent>
          </Select>
        </div>
        {q.isLoading ? <Loading /> : q.error ? <ErrorState error={q.error} /> : rows.length === 0 ? <Empty label="No intersections match" /> : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-left text-xs uppercase text-muted-foreground">
                <tr><th className="py-2">Code</th><th>Name</th><th>Zone</th><th>Mode</th><th>Green min/max</th><th>Status</th><th /></tr>
              </thead>
              <tbody className="divide-y">
                {rows.map((i) => (
                  <tr key={i.id} className="hover:bg-muted/40">
                    <td className="py-2.5 font-semibold text-navy num">{i.code}</td>
                    <td>{i.name}</td>
                    <td>{i.zone}</td>
                    <td className="capitalize">{i.mode}</td>
                    <td className="num">{i.min_green}s / {i.max_green}s</td>
                    <td><StatusBadge status={i.status} /></td>
                    <td className="text-right"><Button size="sm" variant="ghost" asChild><Link to="/intersections/$id" params={{ id: i.id }}>Details</Link></Button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>
    </>
  );
}

function CreateDialog() {
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [f, setF] = useState({ code: "", name: "", zone: "Central" });
  const m = useMutation({
    mutationFn: async () => {
      if (!/^[A-Z0-9-]{3,12}$/.test(f.code)) throw new Error("Code must be 3–12 chars: A–Z, 0–9, dash");
      if (f.name.trim().length < 3) throw new Error("Name is too short");
      const { error } = await supabase.from("intersections").insert({ code: f.code, name: f.name.trim(), zone: f.zone });
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Intersection created");
      qc.invalidateQueries({ queryKey: ["intersections"] });
      setOpen(false);
      setF({ code: "", name: "", zone: "Central" });
    },
    onError: (e: Error) => toast.error(e.message),
  });
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild><Button><Plus className="h-4 w-4" />Add intersection</Button></DialogTrigger>
      <DialogContent>
        <DialogHeader><DialogTitle>New intersection</DialogTitle></DialogHeader>
        <div className="space-y-3">
          <div className="space-y-1"><Label>Code</Label><Input value={f.code} onChange={(e) => setF({ ...f, code: e.target.value.toUpperCase() })} placeholder="SJ-107" /></div>
          <div className="space-y-1"><Label>Name</Label><Input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></div>
          <div className="space-y-1">
            <Label>Zone</Label>
            <Select value={f.zone} onValueChange={(zone) => setF({ ...f, zone })}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>{["Central", "North", "South", "East", "West"].map((z) => <SelectItem key={z} value={z}>{z}</SelectItem>)}</SelectContent>
            </Select>
          </div>
        </div>
        <DialogFooter><Button onClick={() => m.mutate()} disabled={m.isPending}>Create</Button></DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
