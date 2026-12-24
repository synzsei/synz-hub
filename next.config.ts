import { withSentryConfig } from "@sentry/nextjs/config";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

// Adds the release to error reports. With a token, building also gives Sentry the
// source maps, so that reports show the code as it was written.
export default withSentryConfig(nextConfig, {
  org: process.env.SENTRY_ORG,
  project: process.env.SENTRY_PROJECT,
  authToken: process.env.SENTRY_AUTH_TOKEN,
  sourcemaps: {
    upload: Boolean(process.env.SENTRY_AUTH_TOKEN),
    injectDebugIds: Boolean(process.env.SENTRY_AUTH_TOKEN),
  },
  // Without the source maps, reports are only harder to read. That's no reason to
  // keep a new version from going live.
  errorHandler: (error) => console.warn(error),
  // Only errors are reported, so nothing in the app needs to be measured.
  bundleSizeOptimizations: {
    excludeTracing: true,
    excludeDebugStatements: true,
  },
  suppressOnRouterTransitionStartWarning: true,
  autoInstrument: false,
  buildTimeInstrumentation: false,
  telemetry: false,
});
