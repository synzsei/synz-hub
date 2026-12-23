import { eq } from "drizzle-orm";
import { beforeAll, expect, inject, test, vi } from "vitest";

import { getAuth } from "@/server/auth";
import { getDatabase } from "@/server/db";
import { user } from "@/server/db/auth-schema";
import { seedDatabase, seedPassword, seedUsers } from "@/server/db/seed";
import type { Email } from "@/server/email";

const sent = vi.hoisted((): Email[] => []);
vi.mock("@/server/email", async (importActual) => ({
  ...(await importActual<typeof import("@/server/email")>()),
  sendEmail: async (email: Email) => void sent.push(email),
}));

const APP = "http://localhost:3000";

beforeAll(() => {
  vi.stubEnv("DATABASE_URL", inject("databaseUrl"));
  vi.stubEnv("BETTER_AUTH_URL", APP);
  vi.stubEnv("BETTER_AUTH_SECRET", "only-for-tests-0123456789-abcdefghij");
});

async function call(path: string, body?: object, cookie?: string) {
  const response = await getAuth().handler(
    new Request(new URL(path, `${APP}/api/auth/`), {
      method: body ? "POST" : "GET",
      headers: {
        origin: APP,
        ...(body && { "content-type": "application/json" }),
        ...(cookie && { cookie }),
      },
      body: body && JSON.stringify(body),
    }),
  );
  const text = await response.text();
  return {
    status: response.status,
    body: text ? JSON.parse(text) : null,
    location: response.headers.get("location"),
    cookie: response.headers
      .getSetCookie()
      .map((value) => value.split(";")[0])
      .join("; "),
  };
}

const newEmail = () => `${crypto.randomUUID()}@example.com`;
const signUp = (email: string, password: string) =>
  call("sign-up/email", { name: "Test", email, password });
const signIn = (email: string, password: string) =>
  call("sign-in/email", { email, password });
const emailsTo = (email: string) => sent.filter(({ to }) => to === email);
const linkIn = (email: Email) => email.text.match(/https?:\S+\/api\/\S+/)![0];
const isSignedIn = async (cookie: string) =>
  Boolean((await call("get-session", undefined, cookie)).body);

async function verifiedUser(password: string) {
  const email = newEmail();
  await signUp(email, password);
  await call(linkIn(emailsTo(email)[0]));
  return email;
}

test.concurrent(
  "a new User must verify their email before signing in",
  async () => {
    const email = newEmail();
    const created = await signUp(email, "first-password");
    expect(created.status).toBe(200);
    expect(created.cookie).toBe("");

    const early = await signIn(email, "first-password");
    expect(early.status).toBe(403);
    expect(early.body.code).toBe("EMAIL_NOT_VERIFIED");

    const verified = await call(linkIn(emailsTo(email)[0]));
    expect(verified.status).toBe(302);
    expect(await isSignedIn(verified.cookie)).toBe(true);

    expect((await signIn(email, "first-password")).status).toBe(200);
    expect((await signIn(email, "wrong-password")).status).toBe(401);
  },
);

test.concurrent(
  "signing up with a taken email reveals nothing and changes nothing",
  async () => {
    const email = await verifiedUser("first-password");

    const repeat = await signUp(email, "other-password");
    const fresh = await signUp(newEmail(), "other-password");
    expect(repeat.status).toBe(fresh.status);
    expect(Object.keys(repeat.body.user)).toEqual(Object.keys(fresh.body.user));
    expect(repeat.cookie).toBe("");

    expect(emailsTo(email).at(-1)!.subject).toContain("already have");
    expect((await signIn(email, "other-password")).status).toBe(401);
    expect((await signIn(email, "first-password")).status).toBe(200);
  },
);

test.concurrent(
  "a link only activates the password from its own sign-up",
  async () => {
    const email = newEmail();
    await signUp(email, "strangers-password");
    await signUp(email.toUpperCase(), "owners-password");
    const [strangers, owners] = emailsTo(email).map(linkIn);

    const old = await call(`${strangers}`);
    expect(old.cookie).toBe("");
    expect(old.location).toContain("error=");

    expect(await isSignedIn((await call(owners)).cookie)).toBe(true);
    expect((await signIn(email, "strangers-password")).status).toBe(401);
    expect((await signIn(email, "owners-password")).status).toBe(200);
  },
);

test.concurrent(
  "resetting a password signs out everywhere and works once",
  async () => {
    const email = await verifiedUser("first-password");
    const { cookie } = await signIn(email, "first-password");
    expect(await isSignedIn(cookie)).toBe(true);

    await call("request-password-reset", {
      email,
      redirectTo: "/reset-password",
    });
    const opened = await call(linkIn(emailsTo(email).at(-1)!));
    const token = new URL(opened.location!, APP).searchParams.get("token");
    const reset = { token, newPassword: "second-password" };
    expect((await call("reset-password", reset)).status).toBe(200);

    expect(await isSignedIn(cookie)).toBe(false);
    expect((await signIn(email, "first-password")).status).toBe(401);
    expect((await signIn(email, "second-password")).status).toBe(200);
    expect((await call("reset-password", reset)).status).toBe(400);
  },
);

test.concurrent(
  "asking to reset an unknown email looks the same and sends nothing",
  async () => {
    const known = await verifiedUser("first-password");
    const unknown = newEmail();
    const ask = (email: string) => call("request-password-reset", { email });
    const [a, b] = [await ask(known), await ask(unknown)];
    expect(b.status).toBe(a.status);
    expect(b.body).toEqual(a.body);
    expect(emailsTo(unknown)).toEqual([]);
  },
);

test.concurrent("links can't lead to another site", async () => {
  const email = await verifiedUser("first-password");
  const response = await call("request-password-reset", {
    email,
    redirectTo: "https://evil.example/reset-password",
  });
  expect(response.status).toBe(403);
});

test.concurrent("another site can't act for a signed-in User", async () => {
  const email = await verifiedUser("first-password");
  const { cookie } = await signIn(email, "first-password");
  const forged = await getAuth().handler(
    new Request(`${APP}/api/auth/sign-out`, {
      method: "POST",
      headers: { origin: "https://evil.example", cookie },
    }),
  );
  expect(forged.status).toBe(403);
  expect(await isSignedIn(cookie)).toBe(true);
});

test.concurrent(
  "the fake Users can sign in, and seeding twice is safe",
  async () => {
    await seedDatabase(inject("databaseUrl"));
    await seedDatabase(inject("databaseUrl"));
    for (const { email } of seedUsers) {
      expect((await signIn(email, seedPassword)).status).toBe(200);
    }
  },
);

// Runs after the tests above, because it changes the environment they share.
test("production refuses sign-ups until email is set up", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.stubEnv("VERCEL_ENV", "production");
  vi.stubEnv("RESEND_API_KEY", "");
  const email = newEmail();
  const refused = await signUp(email, "first-password");
  vi.stubEnv("VERCEL_ENV", undefined);

  expect(refused.status).toBe(503);
  expect(refused.body.code).toBe("EMAIL_UNAVAILABLE");
  expect(
    await getDatabase().select().from(user).where(eq(user.email, email)),
  ).toEqual([]);
});
