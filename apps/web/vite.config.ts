import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    // Lets a Cloudflare quick tunnel (random *.trycloudflare.com hostname
    // per run) reach the dev server for real cross-device/cross-network
    // diagnostic testing. Dev-server-only — vite build/production are
    // unaffected.
    allowedHosts: [".trycloudflare.com"]
  },
  test: {
    environment: "node",
    include: ["test/**/*.test.ts"]
  }
});
