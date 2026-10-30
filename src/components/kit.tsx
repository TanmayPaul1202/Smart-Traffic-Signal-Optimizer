import type { ReactNode } from "react";
import { AlertTriangle, Inbox, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";

export function Panel({ title, subtitle, actions, children, className }: { title?: string; subtitle?: string; actions?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={cn("rounded-2xl border border-border/80 bg-card/75 p-5 shadow-card transition-colors duration-300 hover:border-primary/20", className)}>
      {(title || actions) && (
        <div className="mb-4 flex flex-wrap items-start justify-between gap-2">
          <div>
            {title && <h2 className="text-sm font-semibold tracking-tight text-foreground">{title}</h2>}
            {subtitle && <p className="mt-1 text-xs text-muted-foreground">{subtitle}</p>}
          </div>
          {actions}
        </div>
      )}
      {children}
    </section>
  );
}

export function Stat({ label, value, hint, icon, tone = "default" }: { label: string; value: ReactNode; hint?: string; icon?: ReactNode; tone?: "default" | "success" | "warning" | "danger" }) {
  const toneCls = { default: "text-primary bg-accent", success: "text-success bg-success/10", warning: "text-warning-foreground bg-warning/20", danger: "text-destructive bg-destructive/10" }[tone];
  return (
    <div className="rounded-2xl border border-border/80 bg-card/75 p-4 shadow-card transition-all duration-300 hover:-translate-y-0.5 hover:border-primary/25 hover:bg-card">
      <div className="flex items-center justify-between">
        <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{label}</p>
        {icon && <span className={cn("rounded-lg p-2 ring-1 ring-inset ring-white/5", toneCls)}>{icon}</span>}
      </div>
      <p className="mt-3 text-[27px] font-semibold tracking-[-.04em] text-foreground num">{value}</p>
      {hint && <p className="mt-1 text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
}

export function Loading({ label = "Loading…" }: { label?: string }) {
  return (
    <div className="flex items-center justify-center gap-2 py-10 text-sm text-muted-foreground">
      <Loader2 className="h-4 w-4 animate-spin" /> {label}
    </div>
  );
}
export function Empty({ label, children }: { label: string; children?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 py-10 text-sm text-muted-foreground">
      <Inbox className="h-6 w-6" /> {label}
      {children}
    </div>
  );
}
export function ErrorState({ error }: { error: unknown }) {
  return (
    <div className="flex items-center gap-2 rounded-md border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive">
      <AlertTriangle className="h-4 w-4" /> {error instanceof Error ? error.message : "Something went wrong"}
    </div>
  );
}

export function SourceBadge({ source }: { source: string }) {
  const map: Record<string, { label: string; cls: string }> = {
    simulation: { label: "Simulated", cls: "bg-accent text-accent-foreground" },
    seed: { label: "Seeded demo", cls: "bg-muted text-muted-foreground" },
    ai_detection: { label: "AI detection", cls: "bg-success/15 text-success" },
    demo_detection: { label: "Demo detection", cls: "bg-warning/20 text-warning-foreground" },
  };
  const m = map[source] ?? { label: source, cls: "bg-muted text-muted-foreground" };
  return <Badge variant="outline" className={cn("border-0", m.cls)}>{m.label}</Badge>;
}

export function StatusBadge({ status }: { status: string }) {
  const cls: Record<string, string> = {
    online: "bg-success/15 text-success",
    maintenance: "bg-warning/20 text-warning-foreground",
    offline: "bg-destructive/10 text-destructive",
    pending: "bg-warning/20 text-warning-foreground",
    active: "bg-destructive/10 text-destructive",
    completed: "bg-success/15 text-success",
    rejected: "bg-muted text-muted-foreground",
    cancelled: "bg-muted text-muted-foreground",
  };
  return <Badge variant="outline" className={cn("border-0 capitalize", cls[status] ?? "bg-muted")}>{status}</Badge>;
}

export const fmt = (n: number, d = 0) => Number(n).toLocaleString(undefined, { maximumFractionDigits: d, minimumFractionDigits: d });
