import base from "./playwright.config";
import { defineConfig } from "@playwright/test";
// Runs the e2e specs against the live production site (no local servers).
export default defineConfig({ ...base, webServer: undefined, timeout: 90_000, use: { ...base.use, baseURL: "https://www.fd9.tech" } });
