import { createFileRoute } from "@tanstack/react-router";
import { getPublicSiteUrl } from "@/lib/public-site-url";

export const Route = createFileRoute("/sitemap.xml")({
  server: {
    handlers: {
      GET: async () => {
        const configuredSiteUrl = getPublicSiteUrl(import.meta.env["VITE_SITE_URL"]);
        if (!configuredSiteUrl) {
          return new Response("Sitemap unavailable: configure VITE_SITE_URL as the public HTTPS origin.\n", { status: 503, headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store" } });
        }
        const siteUrl = new URL(configuredSiteUrl);
        const urls = [new URL("/", siteUrl), new URL("/privacy", siteUrl)];
        const entries = urls.map((url) => `<url><loc>${url.href.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;").replaceAll("'", "&apos;")}</loc></url>`).join("");
        return new Response(`<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${entries}</urlset>`, {
          headers: { "content-type": "application/xml; charset=utf-8", "cache-control": "public, max-age=3600, s-maxage=3600" },
        });
      },
    },
  },
});
