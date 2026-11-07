import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Loader2, Activity, ShieldCheck, Zap, ArrowUpRight, Eye, EyeOff } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { BrandMark } from "@/components/brand-mark";

export const Route = createFileRoute("/auth")({
  head: () => ({
    meta: [
      { title: "Sign in – Smart Traffic Signal Optimizer" },
      { name: "description", content: "Sign in to the Smart Traffic Signal Optimizer command center." },
      { name: "robots", content: "noindex, nofollow" },
      { property: "og:title", content: "Sign in – Smart Traffic Signal Optimizer" },
      { property: "og:description", content: "Sign in to the Smart Traffic Signal Optimizer command center." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "twitter:title", content: "Sign in – Smart Traffic Signal Optimizer" },
      { name: "twitter:description", content: "Sign in to the Smart Traffic Signal Optimizer command center." },
    ],
  }),
  component: AuthPage,
});

function AuthPage() {
  const { session } = useAuth();
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [name, setName] = useState("");
  const [authMode, setAuthMode] = useState("signin");

  useEffect(() => {
    if (session) navigate({ to: "/dashboard" });
  }, [session, navigate]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.hash.slice(1));
    const oauthError = params.get("error_description") ?? params.get("error");
    if (!oauthError) return;

    toast.error(oauthError);
    window.history.replaceState(window.history.state, "", `${window.location.pathname}${window.location.search}`);
  }, []);

  async function signIn(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const { data, error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
      if (error) throw error;
      if (!data.session) throw new Error("Sign-in completed without a session. Please try again.");
      await navigate({ to: "/dashboard" });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to sign in. Please try again.");
    } finally {
      setBusy(false);
    }
  }
  async function signUp(e: React.FormEvent) {
    e.preventDefault();
    const fullName = name.trim();
    if (!fullName) { toast.error("Please enter your full name"); return; }
    if (password.length < 8) { toast.error("Password must be at least 8 characters"); return; }
    setBusy(true);
    try {
      const { data, error } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: { emailRedirectTo: `${window.location.origin}/auth`, data: { full_name: fullName } },
      });
      if (error) throw error;
      if (data.session) {
        toast.success("Your account is ready.");
        await navigate({ to: "/dashboard" });
      }
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to create your account. Please try again.");
    } finally {
      setBusy(false);
    }
  }
  async function google() {
    setBusy(true);
    try {
      const { error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: { redirectTo: new URL("/auth", window.location.origin).toString() },
      });
      if (error) throw error;
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Google sign-in failed. Please try again.");
      setBusy(false);
    }
  }

  return (
    <div className="relative grid h-dvh overflow-hidden lg:grid-cols-[1.08fr_.92fr]">
      <div className="relative hidden flex-col justify-between overflow-hidden border-r border-blue-100 bg-gradient-to-br from-blue-50 via-white to-cyan-50 p-10 text-sidebar-foreground lg:flex xl:p-14">
        <div className="absolute inset-0 opacity-50" style={{ backgroundImage: "linear-gradient(rgba(54,117,190,.07) 1px, transparent 1px),linear-gradient(90deg,rgba(54,117,190,.07) 1px,transparent 1px)", backgroundSize: "48px 48px", maskImage: "linear-gradient(to bottom,black,transparent 80%)" }} />
        <div className="absolute -right-40 top-16 h-[520px] w-[520px] rounded-full border border-cyan-400/20 shadow-[0_0_120px_rgba(14,165,233,.12)]" />
          <div className="relative flex items-center gap-3 font-semibold tracking-tight text-sidebar-accent-foreground">
          <span className="grid h-10 w-10 shrink-0 place-items-center"><BrandMark className="h-full w-full object-contain" /></span><span className="max-w-[230px] leading-tight">Smart Traffic Signal Optimizer</span>
        </div>
        <div className="relative space-y-8">
          <div className="inline-flex items-center gap-2 rounded-full border border-primary/20 bg-primary/[.08] px-3 py-1.5 text-[10px] font-semibold uppercase tracking-[.16em] text-primary"><Activity className="h-3.5 w-3.5" /> Urban mobility intelligence</div>
          <div className="space-y-4">
          <h1 className="max-w-xl text-5xl font-semibold leading-[1.06] tracking-[-.055em] text-slate-900 xl:text-6xl">Move cities forward.<br/><span className="bg-gradient-to-r from-blue-600 to-cyan-500 bg-clip-text text-transparent">One signal at a time.</span></h1>
          <p className="max-w-md text-sm leading-6 text-sidebar-foreground">A unified command platform for adaptive signals, incident response, and city-scale traffic insight.</p>
          </div>
          <div className="grid max-w-lg grid-cols-2 gap-3">
            <div className="rounded-2xl border border-blue-100 bg-white/75 p-4 shadow-sm backdrop-blur"><Zap className="mb-4 h-4 w-4 text-cyan-600"/><p className="text-sm font-medium text-slate-900">Adaptive control</p><p className="mt-1 text-xs text-slate-500">Respond to changing demand</p></div>
            <div className="rounded-2xl border border-blue-100 bg-white/75 p-4 shadow-sm backdrop-blur"><ShieldCheck className="mb-4 h-4 w-4 text-emerald-600"/><p className="text-sm font-medium text-slate-900">Mission ready</p><p className="mt-1 text-xs text-slate-500">Built for every operator</p></div>
          </div>
          <div className="absolute -right-2 bottom-6 hidden w-[44%] rounded-2xl border border-blue-100 bg-white/90 p-4 shadow-xl xl:block">
            <div className="mb-3 flex items-center justify-between text-[10px] uppercase tracking-widest text-slate-500"><span>Network pulse</span><span className="flex items-center gap-1.5 text-emerald-700"><i className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-500"/>Nominal</span></div>
            <div className="relative h-24 overflow-hidden rounded-xl bg-blue-50" style={{ backgroundImage: "linear-gradient(rgba(85,128,180,.12) 1px,transparent 1px),linear-gradient(90deg,rgba(85,128,180,.12) 1px,transparent 1px)", backgroundSize: "22px 22px" }}>
              <div className="absolute left-[-10%] top-1/2 h-2 w-[120%] -translate-y-1/2 rotate-[-15deg] bg-slate-700/70"/><div className="absolute left-1/2 top-[-20%] h-[140%] w-2 -translate-x-1/2 rotate-[18deg] bg-slate-700/70"/>
              <div className="absolute left-[24%] top-[25%] h-2 w-2 animate-ping rounded-full bg-cyan-300"/><div className="absolute left-[68%] top-[55%] h-2 w-2 rounded-full bg-emerald-300 shadow-[0_0_16px_4px_rgba(52,211,153,.35)]"/><div className="absolute left-[43%] top-[70%] h-2 w-2 rounded-full bg-sky-300 shadow-[0_0_16px_4px_rgba(56,189,248,.35)]"/>
            </div>
          </div>
        </div>
        <p className="relative text-[10px] text-slate-500">Demonstration environment · No connection to public traffic signals</p>
      </div>
      <div className="relative flex min-h-0 items-center justify-center overflow-hidden p-3 sm:p-6 lg:p-8">
        <div className="pointer-events-none absolute -right-24 top-1/4 h-80 w-80 rounded-full bg-sky-200/30 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 -left-24 h-72 w-72 rounded-full bg-blue-100/70 blur-3xl" />
        <div className="auth-page-card relative w-full max-w-[440px] rounded-[28px] border border-white/80 bg-white/75 p-5 shadow-[0_28px_90px_-42px_rgba(31,77,139,.28)] ring-1 ring-blue-950/[.035] backdrop-blur-xl sm:p-7">
          <div className="mb-6 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <span className="grid h-10 w-10 shrink-0 place-items-center"><BrandMark className="h-full w-full object-contain" /></span>
              <div><p className="max-w-[190px] text-xs font-semibold leading-tight tracking-tight text-slate-900">Smart Traffic Signal Optimizer</p><p className="mt-1 text-[8px] font-semibold uppercase tracking-[.12em] text-slate-400">Intelligent Adaptive Traffic Management System</p></div>
            </div>
            <div className="flex items-center gap-1.5 rounded-full border border-emerald-200/80 bg-emerald-50 px-2.5 py-1.5 text-[10px] font-medium text-emerald-700"><span className="h-1.5 w-1.5 rounded-full bg-emerald-500"/> Secure</div>
          </div>
          <div className="mb-6">
            <p className="mb-2 text-[10px] font-semibold uppercase tracking-[.2em] text-blue-600">Operator portal</p>
            <h2 className="text-[32px] font-semibold leading-tight tracking-[-.05em] text-slate-950">{authMode === "signin" ? "Welcome back" : "Create your account"}</h2>
            <p className="mt-2 text-[13px] text-slate-500">{authMode === "signin" ? "Sign in to access your traffic operations workspace." : "Set up your operator account to access the command center."}</p>
          </div>
          <Tabs value={authMode} onValueChange={setAuthMode}>
            <TabsList className="grid h-12 w-full grid-cols-2 rounded-xl border border-slate-200/80 bg-slate-100/80 p-1">
              <TabsTrigger value="signin">Sign in</TabsTrigger>
              <TabsTrigger value="signup">Create account</TabsTrigger>
            </TabsList>
            <TabsContent value="signin">
              <form onSubmit={signIn} className="space-y-5 pt-4">
                <div className="space-y-2"><Label htmlFor="signin-email" className="text-xs font-semibold text-slate-700">Work email</Label><Input id="signin-email" name="email" autoComplete="email" className="h-12 rounded-xl border-slate-200 bg-white/80 px-4 shadow-sm placeholder:text-slate-400 focus-visible:ring-blue-500/30" type="email" placeholder="you@organization.gov" required value={email} onChange={(e) => setEmail(e.target.value)} /></div>
                <div className="space-y-2"><Label htmlFor="signin-password" className="text-xs font-semibold text-slate-700">Password</Label><div className="relative"><Input id="signin-password" name="password" autoComplete="current-password" className="h-12 rounded-xl border-slate-200 bg-white/80 px-4 pr-12 shadow-sm focus-visible:ring-blue-500/30" type={showPassword ? "text" : "password"} placeholder="Enter your password" required value={password} onChange={(e) => setPassword(e.target.value)} /><button type="button" className="absolute inset-y-0 right-0 flex w-12 items-center justify-center text-slate-500 hover:text-slate-800" onClick={() => setShowPassword((visible) => !visible)} aria-label={showPassword ? "Hide password" : "Show password"} aria-pressed={showPassword}><span className="sr-only">{showPassword ? "Hide password" : "Show password"}</span>{showPassword ? <EyeOff className="h-4 w-4" aria-hidden="true" /> : <Eye className="h-4 w-4" aria-hidden="true" />}</button></div></div>
                <Button type="submit" className="h-12 w-full rounded-xl bg-gradient-to-r from-blue-600 to-blue-500 font-semibold shadow-lg shadow-blue-600/20 transition-all hover:-translate-y-0.5 hover:from-blue-700 hover:to-blue-600" disabled={busy}>{busy && <Loader2 className="h-4 w-4 animate-spin" />}{busy ? "Signing in…" : "Sign in to command center"} {!busy && <ArrowUpRight className="ml-auto h-4 w-4"/>}</Button>
              </form>
            </TabsContent>
            <TabsContent value="signup">
              <form onSubmit={signUp} className="space-y-4 pt-4">
                <div className="space-y-2"><Label htmlFor="signup-name" className="text-xs font-semibold text-slate-700">Full name</Label><Input id="signup-name" name="name" autoComplete="name" className="h-11 rounded-xl border-slate-200 bg-white/80 px-4" placeholder="Your full name" required value={name} onChange={(e) => setName(e.target.value)} /></div>
                <div className="space-y-2"><Label htmlFor="signup-email" className="text-xs font-semibold text-slate-700">Work email</Label><Input id="signup-email" name="email" autoComplete="email" className="h-11 rounded-xl border-slate-200 bg-white/80 px-4" type="email" placeholder="you@organization.gov" required value={email} onChange={(e) => setEmail(e.target.value)} /></div>
                <div className="space-y-2"><Label htmlFor="signup-password" className="text-xs font-semibold text-slate-700">Password</Label><div className="relative"><Input id="signup-password" name="new-password" autoComplete="new-password" className="h-11 rounded-xl border-slate-200 bg-white/80 px-4 pr-12" type={showPassword ? "text" : "password"} placeholder="At least 8 characters" required minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} /><button type="button" className="absolute inset-y-0 right-0 flex w-12 items-center justify-center text-slate-500 hover:text-slate-800" onClick={() => setShowPassword((visible) => !visible)} aria-label={showPassword ? "Hide password" : "Show password"} aria-pressed={showPassword}><span className="sr-only">{showPassword ? "Hide password" : "Show password"}</span>{showPassword ? <EyeOff className="h-4 w-4" aria-hidden="true" /> : <Eye className="h-4 w-4" aria-hidden="true" />}</button></div></div>
                <p className="text-xs text-slate-500">The first account becomes Administrator. Later accounts get read-only access; a project administrator can grant operational roles.</p>
                <Button type="submit" className="h-12 w-full rounded-xl bg-gradient-to-r from-blue-600 to-blue-500 font-semibold shadow-lg shadow-blue-600/20 hover:from-blue-700 hover:to-blue-600" disabled={busy}>{busy && <Loader2 className="h-4 w-4 animate-spin" />}{busy ? "Creating account…" : "Create operator account"}</Button>
              </form>
            </TabsContent>
          </Tabs>
          <div className="relative my-5 text-center text-[10px] font-medium uppercase tracking-[.16em] text-slate-400"><span className="relative bg-white px-3">or continue with</span><span className="absolute left-0 right-0 top-1/2 -z-10 border-t border-slate-200"/></div>
          <Button type="button" variant="outline" className="h-12 w-full rounded-xl border-slate-200 bg-white font-medium text-slate-700 shadow-sm transition-colors hover:bg-slate-50" onClick={google} disabled={busy}><GoogleLogo />{busy ? "Connecting…" : "Continue with Google"}</Button>
        </div>
      </div>
    </div>
  );
}

function GoogleLogo() {
  return (
    <svg className="mr-2 h-5 w-5 shrink-0" viewBox="0 0 48 48" aria-hidden="true">
      <path fill="#4285F4" d="M43.6 24.5c0-1.4-.1-2.8-.4-4.1H24v7.8h11a9.4 9.4 0 0 1-4.1 6.2v5.1h6.6c3.9-3.6 6.1-8.8 6.1-15Z" />
      <path fill="#34A853" d="M24 44c5.5 0 10.1-1.8 13.5-4.9l-6.6-5.1c-1.8 1.2-4.1 2-6.9 2-5.3 0-9.8-3.6-11.4-8.4H5.8v5.3A20 20 0 0 0 24 44Z" />
      <path fill="#FBBC05" d="M12.6 27.6a12 12 0 0 1 0-7.2v-5.3H5.8a20 20 0 0 0 0 17.8l6.8-5.3Z" />
      <path fill="#EA4335" d="M24 12c3 0 5.7 1 7.8 3.1l5.9-5.9C34.1 5.8 29.5 4 24 4A20 20 0 0 0 5.8 15.1l6.8 5.3C14.2 15.6 18.7 12 24 12Z" />
    </svg>
  );
}
