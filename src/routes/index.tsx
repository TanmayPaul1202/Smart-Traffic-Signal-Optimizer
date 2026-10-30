import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Smart Traffic Signal Optimizer – Command Center" },
      { name: "description", content: "Smart-city traffic command center with adaptive signals and emergency priority." },
      { property: "og:title", content: "Smart Traffic Signal Optimizer – Command Center" },
      { property: "og:description", content: "Smart-city traffic command center with adaptive signals and emergency priority." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  beforeLoad: () => {
    throw redirect({ to: "/dashboard" });
  },
});
