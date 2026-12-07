import { defineConfig, devices } from "@playwright/test";

// Screenshots of Grafana (dashboard + alert rules) for the CI artifact; run after the alert drill.
export default defineConfig({
  testDir: "./observability",
  workers: 1,
  timeout: 90_000,
  reporter: [["list"]],
  use: { baseURL: process.env.GRAFANA_URL ?? "http://localhost:3001", viewport: { width: 1600, height: 1400 } },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"], viewport: { width: 1600, height: 1400 } } }],
});
