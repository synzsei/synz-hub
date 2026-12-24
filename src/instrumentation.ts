import * as Sentry from "@sentry/nextjs";

import { reportOptions } from "@/lib/error-reports";

export function register() {
  Sentry.init(reportOptions);
}

/** Errors in pages and Route Handlers that nothing caught. */
export const onRequestError = Sentry.captureRequestError;
