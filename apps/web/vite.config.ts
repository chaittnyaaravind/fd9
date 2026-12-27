import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [react()],
  build: {
    // Self-hosted fonts stay real files: the CSP allows font-src 'self' only,
    // so an inlined data: font would be blocked.
    assetsInlineLimit: (file) => (/\.woff2?$/.test(file) ? false : undefined)
  },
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
