import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "SmartJunction AI – Command Center" },
      { name: "description", content: "Smart-city traffic command center with adaptive signals and emergency priority." },
      { property: "og:title", content: "SmartJunction AI – Command Center" },
      { property: "og:description", content: "Smart-city traffic command center with adaptive signals and emergency priority." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  beforeLoad: () => {
    throw redirect({ to: "/dashboard" });
  },
});
