// @vitest-environment node
import { afterEach, beforeEach, expect, test, vi } from "vitest";

import { canSendEmail, sendEmail } from "@/server/email";

const send = vi.hoisted(() => vi.fn());
vi.mock("resend", () => ({
  Resend: class {
    emails = { send };
  },
}));

const report = vi.hoisted(() => vi.fn());
vi.mock("./report-problem.ts", () => ({ reportProblem: report }));

const email = { to: "dana@example.com", subject: "Hi", text: "secret-link" };
const log = vi.spyOn(console, "log").mockImplementation(() => {});

beforeEach(() => {
  vi.stubEnv("RESEND_API_KEY", "");
  vi.stubEnv("EMAIL_FROM", "");
  vi.stubEnv("EMAIL_OUTBOX", "");
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.clearAllMocks();
});

test.each([undefined, "preview"])(
  "emails are printed, not sent, when VERCEL_ENV is %s",
  async (environment) => {
    vi.stubEnv("VERCEL_ENV", environment);
    vi.stubEnv("RESEND_API_KEY", "key");
    vi.stubEnv("EMAIL_FROM", "hub@example.com");
    await sendEmail(email);
    expect(log.mock.calls.flat().join()).toContain("secret-link");
    expect(send).not.toHaveBeenCalled();
  },
);

test("production sends through Resend and never prints the email", async () => {
  vi.stubEnv("VERCEL_ENV", "production");
  vi.stubEnv("RESEND_API_KEY", "key");
  vi.stubEnv("EMAIL_FROM", "hub@example.com");
  send.mockResolvedValue({ error: null });
  await sendEmail(email);
  expect(send).toHaveBeenCalledWith({ from: "hub@example.com", ...email });
  expect(log).not.toHaveBeenCalled();
});

test("production without Resend fails clearly and never prints the email", async () => {
  vi.stubEnv("VERCEL_ENV", "production");
  expect(canSendEmail()).toBe(false);
  await expect(sendEmail(email)).rejects.toThrow(
    "set RESEND_API_KEY and EMAIL_FROM",
  );
  expect(log).not.toHaveBeenCalled();
});

test("a refusal from Resend is an error that doesn't repeat the email", async () => {
  vi.stubEnv("VERCEL_ENV", "production");
  vi.stubEnv("RESEND_API_KEY", "key");
  vi.stubEnv("EMAIL_FROM", "hub@example.com");
  send.mockResolvedValue({ error: { message: "domain not verified" } });
  const error: Error = await sendEmail(email).catch((e) => e);
  expect(error.message).toContain("domain not verified");
  expect(error.message).not.toContain("secret-link");
  // Someone has to know that emails don't arrive.
  expect(report).toHaveBeenCalledExactlyOnceWith(expect.any(String), error);
});
