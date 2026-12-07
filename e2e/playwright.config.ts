import { defineConfig, devices } from "@playwright/test";

// One spec file per feature (tests/NN-feature.spec.ts ↔ a GitHub issue labelled e2e-test).
// Runs against a stack with fresh demo data: `docker compose up --build` in the repo root.
export default defineConfig({
  testDir: "./tests",
  // Specs share one database, so they run one after another in file order.
  workers: 1,
  fullyParallel: false,
  retries: process.env.CI ? 1 : 0,
  timeout: 60_000,
  expect: { timeout: 15_000 },
  reporter: process.env.CI ? [["list"], ["github"], ["html", { open: "never" }]] : [["list"]],
  use: {
    baseURL: process.env.BASE_URL ?? "http://localhost:3000",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    viewport: { width: 1440, height: 1000 },
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 1000 } } }],
});
