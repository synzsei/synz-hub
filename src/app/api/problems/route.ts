import { POST as forward } from "@sentry/nextjs/tunnel";

/** A report is a few thousand characters: see error-reports.ts. */
const MAX_BYTES = 200_000;

/**
 * Passes error reports from the browser on to Sentry, because ad blockers stop
 * what goes there directly. Signed-out visitors can use it too. Sentry's code
 * refuses whatever isn't meant for the project in NEXT_PUBLIC_SENTRY_DSN.
 */
export async function POST(request: Request) {
  const length = request.headers.get("content-length") ?? "";
  if (Number(length) > MAX_BYTES) return new Response(null, { status: 413 });

  // Without the visitor's own headers: Sentry's code would also pass on their IP
  // address and the page's full address, which can hold a sign-in link.
  return forward(
    new Request(request.url, {
      method: "POST",
      headers: { "content-length": length },
      body: request.body,
      duplex: "half",
    } as RequestInit),
  );
}
