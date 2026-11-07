import { createFileRoute, Link } from "@tanstack/react-router";
import { getPublicSiteUrl } from "@/lib/public-site-url";

const siteUrl = getPublicSiteUrl(import.meta.env["VITE_SITE_URL"]);

export const Route = createFileRoute("/privacy")({
  head: () => ({
    meta: [
      { title: "Privacy Policy – Smart Traffic Signal Optimizer" },
      { name: "description", content: "Learn what information Smart Traffic Signal Optimizer processes and how its demo services handle it." },
      { property: "og:title", content: "Privacy Policy – Smart Traffic Signal Optimizer" },
      { property: "og:description", content: "Information about account data, analytics choices, and submitted detection frames." },
      ...(siteUrl ? [{ property: "og:url", content: `${siteUrl}/privacy` }] : []),
      { name: "twitter:card", content: "summary" },
      { name: "twitter:title", content: "Privacy Policy – Smart Traffic Signal Optimizer" },
      { name: "twitter:description", content: "Learn what information this demonstration processes and how to contact the deployment operator." },
    ],
    links: siteUrl ? [{ rel: "canonical", href: `${siteUrl}/privacy` }] : [],
  }),
  component: PrivacyPage,
});

function PrivacyPage() {
  return (
    <main className="mx-auto min-h-screen max-w-3xl px-5 py-12 text-slate-800 sm:px-8">
      <Link to="/" className="text-sm font-medium text-blue-700 underline">← Smart Traffic Signal Optimizer</Link>
      <nav aria-label="Breadcrumb" className="mt-5 text-sm text-slate-500"><ol className="flex gap-2"><li><Link to="/" className="underline">Home</Link></li><li aria-hidden="true">/</li><li aria-current="page">Privacy Policy</li></ol></nav>
      <h1 className="mt-8 text-3xl font-semibold tracking-tight">Privacy Policy</h1>
      <p className="mt-2 text-sm text-slate-500">Last updated: November 7, 2026</p>
      <p className="mt-6 leading-7">Smart Traffic Signal Optimizer is a demonstration project. It does not connect to public traffic signals or roadside controllers. This page describes the information the application may process when you use a configured deployment.</p>
      <h2 className="mt-8 text-xl font-semibold">Information processed</h2>
      <ul className="mt-3 list-disc space-y-2 pl-6 leading-7">
        <li>When you create an account, Supabase Auth processes your email address, password credentials, and the name you provide. Passwords are handled by Supabase Auth and are not available to this application.</li>
        <li>Authenticated workspace use may create traffic simulation snapshots, intersection settings, emergency-priority requests, and vehicle-detection records in the configured Supabase project.</li>
        <li>If you submit an image, video frame, or webcam frame to detection, the selected frame is sent to the separately configured vision service for inference. Avoid submitting identifiable people, license plates, or other sensitive information. The operator controls the service and its retention configuration.</li>
        <li>Supabase, Google OAuth (if enabled), the configured hosting provider, and the optional vision service process information needed to provide their services under their own terms.</li>
      </ul>
      <h2 className="mt-8 text-xl font-semibold">Analytics and storage</h2>
      <p className="mt-3 leading-7">Google Analytics is disabled unless a deployment configures a GA4 measurement ID and you choose Accept analytics. You can reject analytics; in that case the analytics script is not loaded. Your choice is stored in browser local storage. Supabase Auth also uses browser storage to maintain your sign-in session. This demonstration does not intentionally collect precise location data.</p>
      <h2 className="mt-8 text-xl font-semibold">Retention and your choices</h2>
      <p className="mt-3 leading-7">Account and workspace record retention depends on the Supabase project and hosting configuration selected by the deployment operator. Contact that operator to request access, correction, or deletion. Do not use this demonstration for operational traffic control or submit data you are not authorized to share.</p>
      <h2 className="mt-8 text-xl font-semibold">Contact</h2>
      <p className="mt-3 leading-7">The contact form sends your name, email address, and message to the deployment operator's configured HTTPS webhook. The app does not store message contents. A short-lived rate limit may use the request IP address in server memory; the hosting provider may also log requests. The webhook provider may retain submitted data under its own terms. If the operator has not configured the integration, the form reports that messages cannot currently be delivered. Contact details are not sent to Google Analytics.</p>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify({
        "@context": "https://schema.org",
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Home", ...(siteUrl ? { item: siteUrl } : {}) },
          { "@type": "ListItem", position: 2, name: "Privacy Policy", ...(siteUrl ? { item: `${siteUrl}/privacy` } : {}) },
        ],
      }).replace(/</g, "\\u003c") }} />
    </main>
  );
}
