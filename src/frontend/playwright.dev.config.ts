import path from "node:path";
import { defineConfig, devices } from "@playwright/test";

const authState =
  process.env.INTUGLE_FLOW_AUTH_STATE ??
  path.resolve(__dirname, "playwright/.auth/dev.json");

export default defineConfig({
  testDir: "./tests/dev",
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 10 * 60 * 1000,
  expect: { timeout: 30_000 },
  reporter: [
    ["list"],
    ["html", { outputFolder: "playwright-report-dev", open: "never" }],
  ],
  use: {
    baseURL: process.env.INTUGLE_FLOW_DEV_URL ?? "https://flow-dev.intugle.ai",
    actionTimeout: 30_000,
    navigationTimeout: 60_000,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    video: "off",
  },
  projects: [
    {
      name: "dev-auth",
      testMatch: "**/*.setup.ts",
      use: {
        ...devices["Desktop Chrome"],
        headless: false,
      },
    },
    {
      name: "chromium-dev",
      testIgnore: "**/*.setup.ts",
      use: {
        ...devices["Desktop Chrome"],
        storageState: authState,
      },
    },
  ],
});
