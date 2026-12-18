import { defineConfig, devices } from "@playwright/test";

/** Servers run from the repo root; an already-running dev server is reused. */
export default defineConfig({
  testDir: "./e2e",
  timeout: 60_000,
  expect: { timeout: 10_000 },
  workers: 1,
  reporter: "list",
  use: { baseURL: "http://localhost:3000", trace: "retain-on-failure" },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: [
    {
      command: "npm run dev -w api",
      cwd: "../..",
      port: 4000,
      reuseExistingServer: true,
      timeout: 120_000,
    },
    {
      command: "npm run dev -w web",
      cwd: "../..",
      port: 3000,
      reuseExistingServer: true,
      timeout: 120_000,
    },
  ],
});
