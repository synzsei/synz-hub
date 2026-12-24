import type { BrowserOptions, ErrorEvent } from "@sentry/nextjs";

/**
 * A message without what Members wrote, emails and sign-in links. Databases and
 * parsers repeat what they choked on, in quotes or after "params:".
 */
function withoutContent(text: string): string {
  return text
    .split("\nparams:")[0]
    .replace(/"[^"]*"?/g, '"…"')
    .replace(/[^\s@<>()]+@[^\s@<>()]+/g, "(email)")
    .replace(/(\/\S*)\?\S*/g, "$1")
    .replace(/\/(invitation|reset-password)\/[^\s/]+/g, "/$1/…")
    .slice(0, 1000);
}

/**
 * Keeps only what's known to be harmless: what went wrong, where in the code,
 * on which page and in which release. Anything new in Sentry stays out.
 */
export function harmless(event: ErrorEvent): ErrorEvent {
  const { exception, message, request, contexts = {} } = event;
  const { browser, os, runtime, nextjs } = contexts;

  return {
    type: event.type,
    event_id: event.event_id,
    timestamp: event.timestamp,
    platform: event.platform,
    level: event.level,
    environment: event.environment,
    release: event.release,
    sdk: event.sdk,
    // Which source maps belong to the code.
    debug_meta: event.debug_meta,
    message: message && withoutContent(message),
    transaction: event.transaction && withoutContent(event.transaction),
    request: request && {
      method: request.method,
      url: request.url && withoutContent(request.url),
    },
    contexts: {
      browser,
      os,
      runtime,
      nextjs: nextjs && {
        request_path:
          nextjs.request_path && withoutContent(String(nextjs.request_path)),
        router_path: nextjs.router_path,
        route_type: nextjs.route_type,
      },
    },
    exception: exception && {
      values: exception.values?.map(
        ({ type, value, stacktrace, mechanism }) => ({
          type,
          value: value && withoutContent(value),
          mechanism: mechanism && {
            type: mechanism.type,
            handled: mechanism.handled,
          },
          stacktrace: stacktrace && {
            // Without the lines of code around it, or the values in it.
            frames: stacktrace.frames?.map((frame) => ({
              abs_path: frame.abs_path,
              filename: frame.filename,
              module: frame.module,
              function: frame.function,
              lineno: frame.lineno,
              colno: frame.colno,
              in_app: frame.in_app,
            })),
          },
        }),
      ),
    },
  };
}

/** The same in the browser and on the server. Without a DSN nothing is sent. */
export const reportOptions = {
  dsn: process.env.NEXT_PUBLIC_SENTRY_DSN,
  // Only errors: no traces, logs, recordings or counts of visits.
  integrations: (all) =>
    all.filter(
      ({ name }) =>
        ![
          "Breadcrumbs",
          "BrowserSession",
          "BrowserTracing",
          "Console",
          "ContextLines",
          "LocalVariables",
          "LocalVariablesAsync",
          "ProcessSession",
        ].includes(name),
    ),
  sendClientReports: false,
  // Otherwise Sentry notes the IP address that a report came from.
  dataCollection: { userInfo: false },
  beforeSend: harmless,
} satisfies Partial<BrowserOptions>;
