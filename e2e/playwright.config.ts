import { defineConfig } from "@playwright/test";

import { TIME_ZONE, WEB_ORIGIN } from "./support/env";

export default defineConfig({
  testDir: "./specs",
  outputDir: "../test-results",
  globalSetup: "./support/server.ts",
  // One worker: the specs share one database.
  workers: 1,
  fullyParallel: false,
  retries: 0,
  // A leftover `.only` would quietly skip the rest of the suite.
  forbidOnly: true,
  timeout: 30_000,
  expect: { timeout: 5_000 },
  reporter: [["list"]],
  use: {
    baseURL: WEB_ORIGIN,
    channel: "chrome",
    locale: "en-US",
    timezoneId: TIME_ZONE,
    colorScheme: "light",
    reducedMotion: "reduce",
    viewport: { width: 1600, height: 1000 },
    screenshot: "only-on-failure",
    trace: "retain-on-failure",
  },
});
