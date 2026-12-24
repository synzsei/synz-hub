import { defineConfig, devices } from "@playwright/test";

const url = "http://localhost:3100";
export const outbox = "test-results/emails.jsonl";

const chrome = devices["Desktop Chrome"];

export default defineConfig({
  testDir: "./e2e",
  outputDir: "./test-results/runs",
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  // Mostly waiting for the database, so two at once fit on GitHub's computers.
  workers: process.env.CI ? 2 : undefined,
  // Each query to Neon takes a while, and some tests follow a whole story.
  timeout: 120_000,
  expect: { timeout: 10_000 },
  use: { baseURL: url, trace: "retain-on-failure" },
  projects: [
    { name: "chromium", grepInvert: /@alone/, use: chrome },
    // Tests of how fast something is, once nothing else runs beside them. A
    // trace copies the whole page at every step, which would be measured too.
    {
      name: "alone",
      grep: /@alone/,
      use: { ...chrome, trace: "off" },
      dependencies: ["chromium"],
    },
  ],
  webServer: {
    command: "node --env-file-if-exists=.env scripts/e2e-server.ts",
    url: `${url}/sign-in`,
    timeout: 90_000,
    gracefulShutdown: { signal: "SIGTERM", timeout: 20_000 },
    env: {
      BETTER_AUTH_URL: url,
      BETTER_AUTH_SECRET: "only-for-tests-0123456789-abcdefghij",
      GOOGLE_CLIENT_ID: "test-client",
      GOOGLE_CLIENT_SECRET: "test-secret",
      EMAIL_OUTBOX: outbox,
    },
  },
});
