import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import type { Session, User } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";

export type AppRole = "admin" | "traffic_police" | "ambulance" | "engineer" | "viewer";
export const ROLE_LABEL: Record<AppRole, string> = {
  admin: "Administrator",
  traffic_police: "Traffic Police",
  ambulance: "Ambulance",
  engineer: "Municipal Engineer",
  viewer: "Read-only Viewer",
};

interface AuthCtx {
  session: Session | null;
  user: User | null;
  role: AppRole | null;
  loading: boolean;
  can: (...roles: AppRole[]) => boolean;
  signOut: () => Promise<void>;
}
const Ctx = createContext<AuthCtx | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [role, setRole] = useState<AppRole | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setLoading(false);
    });
    return () => data.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    const uid = session?.user.id;
    if (!uid) {
      setRole(null);
      return;
    }
    supabase
      .from("user_roles")
      .select("role")
      .eq("user_id", uid)
      .then(({ data }) => {
        const roles = (data ?? []).map((r) => r.role as AppRole);
        const order: AppRole[] = ["admin", "engineer", "traffic_police", "ambulance", "viewer"];
        setRole(order.find((r) => roles.includes(r)) ?? null);
      });
  }, [session?.user.id]);

  const value: AuthCtx = {
    session,
    user: session?.user ?? null,
    role,
    loading,
    can: (...roles) => (role ? roles.includes(role) : false),
    signOut: async () => {
      await supabase.auth.signOut();
    },
  };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAuth() {
  const c = useContext(Ctx);
  if (!c) throw new Error("useAuth must be used inside AuthProvider");
  return c;
}
