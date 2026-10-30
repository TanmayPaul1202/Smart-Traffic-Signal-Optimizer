import { Link, useNavigate } from "@tanstack/react-router";
import { useState, type ReactNode } from "react";
import {
  LayoutDashboard,
  ScanEye,
  TrafficCone,
  Gauge,
  Siren,
  BarChart3,
  MapPin,
  FileText,
  LogOut,
  Menu,
  X,
} from "lucide-react";
import { useAuth, ROLE_LABEL, type AppRole } from "@/hooks/use-auth";
import { useSimulation } from "@/hooks/use-simulation";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { BrandMark } from "@/components/brand-mark";

const NAV: { to: string; label: string; icon: typeof LayoutDashboard; roles?: AppRole[] }[] = [
  { to: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { to: "/detection", label: "AI Detection", icon: ScanEye, roles: ["admin", "engineer", "traffic_police"] },
  { to: "/camera-dashboard", label: "Camera Dashboard", icon: ScanEye },
  { to: "/simulator", label: "Live Simulator", icon: TrafficCone },
  { to: "/optimizer", label: "Signal Optimizer", icon: Gauge, roles: ["admin", "engineer"] },
  { to: "/emergency", label: "Emergency Priority", icon: Siren },
  { to: "/analytics", label: "Analytics", icon: BarChart3 },
  { to: "/intersections", label: "Intersections", icon: MapPin },
  { to: "/reports", label: "Reports", icon: FileText, roles: ["admin", "engineer", "traffic_police"] },
];

export function AppShell({ children }: { children: ReactNode }) {
  const { user, role, signOut } = useAuth();
  const { state } = useSimulation();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const items = NAV.filter((n) => !n.roles || (role && n.roles.includes(role)));

  const nav = (
      <nav className="flex flex-col gap-1">
      {items.map((n) => (
        <Link
          key={n.to}
          to={n.to}
          onClick={() => setOpen(false)}
          className="group flex items-center gap-3 rounded-lg px-3 py-2.5 text-[13px] font-medium text-sidebar-foreground transition-all hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
          activeProps={{ className: "bg-sidebar-accent text-sidebar-accent-foreground shadow-[inset_2px_0_0_0_var(--primary)]" }}
        >
          <n.icon className="h-4 w-4" />
          {n.label}
          {n.to === "/emergency" && state.emergency && <span className="ml-auto h-2 w-2 animate-pulse rounded-full bg-signal-red" />}
        </Link>
      ))}
    </nav>
  );

  return (
    <div className="flex min-h-screen">
      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-40 flex w-[260px] flex-col border-r border-sidebar-border bg-sidebar/95 p-4 shadow-[8px_0_32px_-28px_rgba(20,45,90,.24)] backdrop-blur-xl transition-transform lg:sticky lg:top-0 lg:h-screen lg:translate-x-0",
          open ? "translate-x-0" : "-translate-x-full",
        )}
      >
        <div className="mb-9 flex items-center justify-between px-2 pt-1">
          <div className="flex items-center gap-3 font-semibold tracking-tight text-sidebar-accent-foreground">
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-gradient-to-br from-sky-400 via-blue-600 to-indigo-600 p-2 text-white shadow-md shadow-blue-600/20 ring-1 ring-white/60"><BrandMark className="h-full w-full" /></span>
            <span className="min-w-0 text-[13px] leading-tight">Smart Traffic Signal Optimizer<span className="mt-1 block text-[8px] font-medium uppercase tracking-[.12em] text-muted-foreground">Intelligent Adaptive Traffic Management System</span></span>
          </div>
          <button className="text-sidebar-foreground lg:hidden" onClick={() => setOpen(false)} aria-label="Close menu">
            <X className="h-5 w-5" />
          </button>
        </div>
        <p className="mb-2 px-3 text-[10px] font-semibold uppercase tracking-[.18em] text-muted-foreground">Workspace</p>
        {nav}
        <div className="mt-auto space-y-3 border-t border-sidebar-border pt-4">
          <div className="px-2">
            <p className="truncate text-sm font-medium text-sidebar-accent-foreground">{user?.email}</p>
            <p className="text-xs text-sidebar-foreground">{role ? ROLE_LABEL[role] : "Loading role…"}</p>
          </div>
          <button
            onClick={async () => {
              await signOut();
              navigate({ to: "/auth" });
            }}
            className="flex w-full items-center gap-3 rounded-md px-3 py-2 text-sm text-sidebar-foreground hover:bg-sidebar-accent"
          >
            <LogOut className="h-4 w-4" /> Sign out
          </button>
        </div>
      </aside>
      {open && <div className="fixed inset-0 z-30 bg-foreground/30 lg:hidden" onClick={() => setOpen(false)} />}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex h-[68px] items-center gap-3 border-b border-border/70 bg-background/80 px-4 backdrop-blur-xl lg:px-8">
          <Button variant="ghost" size="icon" className="lg:hidden" onClick={() => setOpen(true)} aria-label="Open menu">
            <Menu className="h-5 w-5" />
          </Button>
          <span className="hidden items-center gap-2 rounded-full border border-amber-500/20 bg-amber-50 px-3 py-1.5 text-[11px] font-medium text-amber-800 sm:flex">
            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-amber-500" /> Simulation environment · isolated from live signals
          </span>
          <div className="ml-auto flex items-center gap-2">
            <span className="hidden rounded-lg border border-border/70 bg-card/50 px-3 py-2 text-[11px] text-muted-foreground sm:inline">SIM · {state.t}s</span>
          </div>
        </header>
        <main className="mx-auto w-full max-w-[1720px] flex-1 p-4 lg:p-8">{children}</main>
      </div>
    </div>
  );
}

export function PageHeader({ title, description, actions }: { title: string; description?: string; actions?: ReactNode }) {
  return (
    <div className="mb-7 flex flex-wrap items-end justify-between gap-4 animate-in fade-in slide-in-from-bottom-2 duration-500">
      <div>
        <h1 className="text-[26px] font-semibold tracking-[-.04em] text-foreground">{title}</h1>
        {description && <p className="mt-1.5 max-w-2xl text-[13px] text-muted-foreground">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}
