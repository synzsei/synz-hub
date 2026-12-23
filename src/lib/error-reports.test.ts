// @vitest-environment node
import * as Sentry from "@sentry/nextjs";
import { afterEach, expect, test, vi } from "vitest";

import { reportOptions } from "@/lib/error-reports";
import { onRequestError } from "@/instrumentation";

const sent: string[] = [];

Sentry.init({
  ...reportOptions,
  dsn: "https://key@errors.example.com/1",
  release: "abc123",
  transport: () => ({
    send: async ([, items]: [unknown, unknown]) => {
      sent.push(JSON.stringify(items));
      return {};
    },
    flush: async () => true,
  }),
});

/** What leaves the app when this error is reported. */
async function reported(error: unknown): Promise<string> {
  Sentry.captureException(error);
  await Sentry.flush();
  expect(sent).toHaveLength(1);
  return sent[0];
}

afterEach(() => {
  sent.length = 0;
  vi.restoreAllMocks();
});

test("a report says what went wrong, where, and in which release", async () => {
  const report = await reported(new TypeError("tasks is not iterable"));
  expect(report).toContain("TypeError");
  expect(report).toContain("tasks is not iterable");
  expect(report).toContain("error-reports.test");
  expect(report).toContain("abc123");
});

test.each([
  [
    "a database error with its values",
    new Error(
      'Failed query: insert into "comment" ("text") values ($1)\nparams: Sam is leaving,dana@example.com',
      {
        cause: new Error(
          'invalid input syntax for type uuid: "Sam is leaving"',
        ),
      },
    ),
  ],
  [
    "a parser's error with the text",
    new SyntaxError(`Unexpected token 'S', "Sam is leaving" is not valid JSON`),
  ],
  [
    "a parser's error with the start of the text",
    new SyntaxError(`Unexpected token 'S', "Sam is leaving on Fr`),
  ],
  ["an email address", new Error("No mailbox for dana@example.com.")],
  [
    "links that sign someone in",
    new Error(
      "Failed: https://hub.example.com/api/auth/reset-password/s3cret?callbackURL=x and /verify-email?token=s3cret and /invitation/s3cret",
    ),
  ],
])("%s stays out of the report", async (_, error) => {
  const report = await reported(error);
  expect(report).not.toMatch(/Sam is leaving|dana@|s3cret/);
});

test("nothing about the visitor or what they sent is in it", async () => {
  Sentry.setUser({ email: "dana@example.com" });
  Sentry.setExtra("comment", "Sam is leaving");
  Sentry.addBreadcrumb({ message: "Sam is leaving" });
  vi.spyOn(console, "error").mockImplementation(() => {});
  await onRequestError(
    new Error("Oops"),
    {
      path: "/api/workspaces/acme/search?q=Sam+is+leaving",
      method: "GET",
      headers: { cookie: "session=s3cret", "x-forwarded-for": "10.1.2.3" },
    },
    {
      routerKind: "App Router",
      routePath: "/api/workspaces/[workspace]/search",
      routeType: "route",
    },
  );
  await Sentry.flush();
  expect(sent).toHaveLength(1);
  expect(sent[0]).toContain("/api/workspaces/acme/search");
  expect(sent[0]).not.toMatch(/Sam|dana@|s3cret|10\.1\.2\.3/);
});
