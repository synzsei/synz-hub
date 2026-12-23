import { captureException, flush } from "@sentry/nextjs";
import { waitUntil } from "@vercel/functions";

/** For an error that was dealt with, but that whoever runs the app must know. */
export function reportProblem(what: string, error: unknown): void {
  console.error(what, error);
  captureException(error);
  // Vercel would stop this server as soon as the answer is sent.
  waitUntil(flush(2000));
}
