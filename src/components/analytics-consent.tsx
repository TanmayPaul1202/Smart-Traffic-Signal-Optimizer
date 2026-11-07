import { useEffect, useRef, useState } from "react";
import { useRouterState } from "@tanstack/react-router";

const measurementId = import.meta.env["VITE_GA4_ID"];
const consentKey = "stso-analytics-consent";

declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: (...args: unknown[]) => void;
  }
}

export function AnalyticsConsent() {
  const [consent, setConsent] = useState<"accepted" | "rejected" | null>(null);
  const lastPageView = useRef<string | null>(null);
  const pathname = useRouterState({ select: (state) => state.location.pathname });

  useEffect(() => {
    try {
      const saved = localStorage.getItem(consentKey);
      if (saved === "accepted" || saved === "rejected") setConsent(saved);
    } catch {
      setConsent("rejected");
    }
  }, []);

  useEffect(() => {
    if (consent !== "accepted" || !measurementId || typeof window === "undefined") return;
    if (!window.gtag) {
      window.dataLayer = window.dataLayer ?? [];
      window.gtag = (...args: unknown[]) => window.dataLayer?.push(args);
      window.gtag("consent", "default", { analytics_storage: "granted", ad_storage: "denied", ad_user_data: "denied", ad_personalization: "denied" });
      window.gtag("js", new Date());
      window.gtag("config", measurementId, { send_page_view: false, anonymize_ip: true });
      const script = document.createElement("script");
      script.id = "stso-ga4-script";
      script.async = true;
      script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(measurementId)}`;
      document.head.appendChild(script);
    }
    if ((pathname === "/" || pathname === "/privacy") && lastPageView.current !== pathname) {
      window.gtag?.("event", "page_view", { page_path: pathname, page_location: window.location.href });
      lastPageView.current = pathname;
    }
  }, [consent, pathname]);

  if (!measurementId) return null;

  function choose(value: "accepted" | "rejected") {
    try {
      localStorage.setItem(consentKey, value);
    } catch {
      // A blocked storage API must not block access to the site.
    }
    setConsent(value);
  }

  return consent === null ? (
    <aside className="fixed inset-x-4 bottom-4 z-50 mx-auto flex max-w-3xl flex-col gap-3 rounded-xl border bg-background p-4 shadow-xl sm:flex-row sm:items-center sm:justify-between" aria-label="Analytics preferences">
      <p className="text-sm text-muted-foreground">Allow optional Google Analytics to help us understand site usage? No analytics run unless you opt in. <a className="underline" href="/privacy">Privacy policy</a></p>
      <div className="flex shrink-0 gap-2">
        <button className="rounded-md border px-3 py-2 text-sm" type="button" onClick={() => choose("rejected")}>Reject</button>
        <button className="rounded-md bg-primary px-3 py-2 text-sm text-primary-foreground" type="button" onClick={() => choose("accepted")}>Accept analytics</button>
      </div>
    </aside>
  ) : (
    <button type="button" className="fixed bottom-3 right-3 z-40 rounded-full border bg-background px-3 py-2 text-xs shadow" onClick={() => setConsent(null)} aria-label="Change analytics preference">
      Analytics: {consent === "accepted" ? "on" : "off"}
    </button>
  );
}
