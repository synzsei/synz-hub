import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [react()],
  resolve: { tsconfigPaths: true },
  test: {
    projects: [
      {
        extends: true,
        test: {
          name: "app",
          environment: "jsdom",
          include: ["src/**/*.test.{ts,tsx}"],
          exclude: ["src/**/*.db.test.ts"],
          setupFiles: ["./vitest.setup.ts"],
        },
      },
      {
        extends: true,
        test: {
          name: "database",
          environment: "node",
          include: ["src/**/*.db.test.ts"],
          globalSetup: ["./tests/database.setup.ts"],
          // Each query to Neon takes a while, so most of the time is waiting.
          // GitHub's computers would only run one file at a time otherwise.
          maxWorkers: 8,
          // Vitest wants this for a project with its own number of workers.
          sequence: { groupOrder: 1 },
          maxConcurrency: 10,
          testTimeout: 60_000,
          hookTimeout: 60_000,
        },
      },
    ],
  },
});
