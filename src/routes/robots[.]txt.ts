import { createFileRoute } from "@tanstack/react-router";
import { getPublicSiteUrl } from "@/lib/public-site-url";

export const Route = createFileRoute("/robots.txt")({
  server: {
    handlers: {
      GET: async () => {
        const configuredSiteUrl = getPublicSiteUrl(import.meta.env["VITE_SITE_URL"]);
        const sitemap = configuredSiteUrl ? `Sitemap: ${new URL("/sitemap.xml", configuredSiteUrl).href}\n` : "";
        return new Response(`User-agent: *\nAllow: /\nDisallow: /auth\nDisallow: /dashboard\nDisallow: /simulator\nDisallow: /optimizer\nDisallow: /detection\nDisallow: /camera-dashboard\nDisallow: /intersections\nDisallow: /analytics\nDisallow: /reports\nDisallow: /emergency\n${sitemap}`, {
          headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "public, max-age=3600, s-maxage=3600" },
        });
      },
    },
  },
});
