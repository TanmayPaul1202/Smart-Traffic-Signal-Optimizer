import tailwindcss from "@tailwindcss/vite";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import react from "@vitejs/plugin-react";
import { nitro } from "nitro/vite";
import tsconfigPaths from "vite-tsconfig-paths";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [
    tailwindcss(),
    tsconfigPaths({ projects: ["./tsconfig.json"] }),
    tanstackStart({
      // Keep TanStack Start's server entry at src/server.ts (the SSR error wrapper).
      server: { entry: "server" },
    }),
    nitro({ defaultPreset: "cloudflare-module" }),
    react(),
  ],
});
