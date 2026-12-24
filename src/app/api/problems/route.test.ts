// @vitest-environment node
import * as Sentry from "@sentry/nextjs";
import { afterEach, expect, test, vi } from "vitest";

import { reportOptions } from "@/lib/error-reports";

import { POST } from "./route";

const dsn = "https://key@errors.example.com/1";
Sentry.init({ ...reportOptions, dsn });

const toSentry = vi.spyOn(globalThis, "fetch");
toSentry.mockImplementation(async () => Response.json({ id: "1" }));
afterEach(() => toSentry.mockClear());

function report(to: string, text = "Oops") {
  const body = [{ dsn: to }, { type: "event" }, { message: text }]
    .map((line) => JSON.stringify(line))
    .join("\n");
  return new Request("https://hub.example.com/api/problems", {
    method: "POST",
    headers: {
      "content-length": String(Buffer.byteLength(body)),
      cookie: "session=s3cret",
      referer: "https://hub.example.com/reset-password?token=s3cret",
      "user-agent": "Dana's browser",
      "x-forwarded-for": "10.1.2.3",
      "x-vercel-forwarded-for": "10.1.2.3",
    },
    body,
  });
}

test("a report goes on to our own project in Sentry", async () => {
  expect((await POST(report(dsn))).status).toBe(200);
  expect(toSentry).toHaveBeenCalledOnce();
  const [url, options] = toSentry.mock.calls[0];
  expect(String(url)).toMatch(
    /^https:\/\/errors\.example\.com\/api\/1\/envelope\/\?/,
  );
  expect(await new Response(options?.body).text()).toContain("Oops");
});

test("nothing about the visitor goes along with it", async () => {
  await POST(report(dsn));
  const headers = JSON.stringify([
    ...new Headers(toSentry.mock.calls[0][1]?.headers),
  ]);
  expect(headers).not.toMatch(/s3cret|10\.1\.2\.3|Dana/);
});

test.each([
  "https://key@elsewhere.example.com/1",
  "https://key@errors.example.com/2",
  "https://other@errors.example.com/1",
])("a report for %s is refused", async (elsewhere) => {
  expect((await POST(report(elsewhere))).status).toBe(403);
  expect(toSentry).not.toHaveBeenCalled();
});

test("something far bigger than a report is refused", async () => {
  expect((await POST(report(dsn, "x".repeat(300_000)))).status).toBe(413);
  expect(toSentry).not.toHaveBeenCalled();
});
