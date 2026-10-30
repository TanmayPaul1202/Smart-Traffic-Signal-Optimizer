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
          className="flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium text-sidebar-foreground transition-colors hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
          activeProps={{ className: "bg-sidebar-accent text-sidebar-accent-foreground" }}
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
          "fixed inset-y-0 left-0 z-40 flex w-64 flex-col bg-sidebar p-4 transition-transform lg:static lg:translate-x-0",
          open ? "translate-x-0" : "-translate-x-full",
        )}
      >
        <div className="mb-6 flex items-center justify-between px-2">
          <div className="flex items-center gap-2 font-bold text-sidebar-accent-foreground">
            <TrafficCone className="h-5 w-5 text-sidebar-primary" /> SmartJunction AI
          </div>
          <button className="text-sidebar-foreground lg:hidden" onClick={() => setOpen(false)} aria-label="Close menu">
            <X className="h-5 w-5" />
          </button>
        </div>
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
        <header className="sticky top-0 z-20 flex h-14 items-center gap-3 border-b bg-card/90 px-4 backdrop-blur lg:px-8">
          <Button variant="ghost" size="icon" className="lg:hidden" onClick={() => setOpen(true)} aria-label="Open menu">
            <Menu className="h-5 w-5" />
          </Button>
          <span className="rounded-full bg-warning/20 px-2.5 py-0.5 text-xs font-semibold text-warning-foreground">
            Simulation environment — not connected to real signals
          </span>
          <span className="ml-auto hidden text-xs text-muted-foreground sm:inline num">sim t = {state.t}s</span>
        </header>
        <main className="flex-1 p-4 lg:p-8">{children}</main>
      </div>
    </div>
  );
}

export function PageHeader({ title, description, actions }: { title: string; description?: string; actions?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-navy">{title}</h1>
        {description && <p className="mt-1 text-sm text-muted-foreground">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}
