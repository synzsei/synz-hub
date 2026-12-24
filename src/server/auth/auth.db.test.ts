import { eq } from "drizzle-orm";
import { beforeAll, expect, inject, test, vi } from "vitest";

import { getAuth } from "@/server/auth";
import { createWorkspace } from "@/server/data/workspaces";
import { getDatabase } from "@/server/db";
import { organization, session, user } from "@/server/db/auth-schema";
import { seedDatabase, seedPassword, seedUsers } from "@/server/db/seed";
import type { Email } from "@/server/email";

import {
  answerFromGoogle,
  type GoogleProfile,
  withFakeGoogle,
} from "../../../tests/fake-google";
import { newLinkName } from "../../../tests/workspaces";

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
  vi.stubEnv("GOOGLE_CLIENT_ID", "test-client");
  vi.stubEnv("GOOGLE_CLIENT_SECRET", "test-secret");
  vi.stubGlobal("fetch", withFakeGoogle(fetch));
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

const googleProfile = (email: string): GoogleProfile => ({
  sub: crypto.randomUUID(),
  email,
  email_verified: true,
  name: "Test",
});

/** Goes to Google and back. */
async function signInWithGoogle(answer: GoogleProfile | "cancel") {
  const start = await call("sign-in/social", {
    provider: "google",
    callbackURL: "/account",
    errorCallbackURL: "/sign-in?next=%2Faccount",
  });
  expect(new URL(start.body.url).origin).toBe("https://accounts.google.com");
  const back = answerFromGoogle(start.body.url, answer);
  return call(back, undefined, start.cookie);
}
const userId = async (cookie: string) =>
  (await call("get-session", undefined, cookie)).body?.user.id;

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
  "the browser can't use Better Auth's own Workspace, Member and Invitation endpoints",
  async () => {
    const email = await verifiedUser("first-password");
    const { cookie } = await signIn(email, "first-password");
    const create = { name: "Sneaky", slug: "api" };
    for (const [path, body] of [
      ["organization/create", create],
      ["organization/create/", create],
      ["organization/%63reate", create],
      ["organization/update", { data: { slug: "api" } }],
      ["organization/list", undefined],
      ["organization/delete", { organizationId: "any" }],
      ["organization/update-member-role", { memberId: "any", role: "owner" }],
      ["organization/remove-member", { memberIdOrEmail: "any" }],
      ["organization/leave", { organizationId: "any" }],
      ["organization/invite-member", { email, role: "owner" }],
      ["organization/accept-invitation", { invitationId: "any" }],
      ["organization/cancel-invitation", { invitationId: "any" }],
    ] as const) {
      const refused = await call(path, body, cookie);
      expect(refused.status, path).toBe(404);
    }
    const all = await getDatabase().select().from(organization);
    expect(all.filter(({ slug }) => slug === "api")).toEqual([]);
  },
);

test.concurrent("a User can sign up and sign in with Google", async () => {
  const profile = googleProfile(newEmail());

  const first = await signInWithGoogle(profile);
  expect(first.location).toBe("/account");
  const id = await userId(first.cookie);
  expect(id).toBeTruthy();

  const again = await signInWithGoogle(profile);
  expect(await userId(again.cookie)).toBe(id);
});

test.concurrent(
  "email first, then Google with the same verified email, is one User",
  async () => {
    const email = await verifiedUser("first-password");
    const byEmail = await signIn(email, "first-password");
    const byGoogle = await signInWithGoogle(googleProfile(email));

    expect(await userId(byGoogle.cookie)).toBeTruthy();
    expect(await userId(byGoogle.cookie)).toBe(await userId(byEmail.cookie));
    expect((await signIn(email, "first-password")).status).toBe(200);
  },
);

test.concurrent(
  "Google replaces a sign-up whose email was never verified",
  async () => {
    const email = newEmail();
    await signUp(email, "strangers-password");
    const strangersLink = linkIn(emailsTo(email)[0]);

    const owner = await signInWithGoogle(googleProfile(email));
    expect(owner.location).toBe("/account");
    expect(await isSignedIn(owner.cookie)).toBe(true);

    expect((await signIn(email, "strangers-password")).status).toBe(401);
    const old = await call(strangersLink);
    expect(old.cookie).toBe("");
    expect(old.location).toContain("error=");
  },
);

test.concurrent(
  "an email Google hasn't verified can't sign up or sign in",
  async () => {
    const claim = async (email: string) => {
      const profile = { ...googleProfile(email), email_verified: false };
      const refused = await signInWithGoogle(profile);
      expect(refused.cookie).not.toContain("session_token");
      expect(refused.location).toMatch(
        /^\/sign-in\?.*error=(email_not_verified|account_not_linked)\b/,
      );
      return profile;
    };
    await claim(await verifiedUser("first-password"));

    // The email's owner signing up later must not let the stranger in.
    const email = newEmail();
    const stranger = await claim(email);
    await signUp(email, "owners-password");
    await call(linkIn(emailsTo(email)[0]));
    const retry = await signInWithGoogle(stranger);
    expect(retry.cookie).not.toContain("session_token");
    expect((await signIn(email, "owners-password")).status).toBe(200);
  },
);

test.concurrent(
  "an unverified Google email leaves an unfinished sign-up alone",
  async () => {
    const email = newEmail();
    await signUp(email, "owners-password");
    await signInWithGoogle({ ...googleProfile(email), email_verified: false });

    const verified = await call(linkIn(emailsTo(email)[0]));
    expect(await isSignedIn(verified.cookie)).toBe(true);
    expect((await signIn(email, "owners-password")).status).toBe(200);
  },
);

test.concurrent("canceling at Google returns to sign-in", async () => {
  const canceled = await signInWithGoogle("cancel");
  expect(canceled.location).toBe(
    "/sign-in?next=%2Faccount&error=access_denied",
  );
  expect(canceled.cookie).not.toContain("session_token");
});

test.concurrent("a stale Google link returns to sign-in", async () => {
  const stale = await call("callback/google?code=old&state=unknown");
  expect(stale.location).toBe(`${APP}/sign-in?error=state_mismatch`);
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

const deleteAccount = (cookie: string, password?: string) =>
  call("delete-user", { password }, cookie);

test.concurrent("deleting an account takes the password", async () => {
  const email = await verifiedUser("first-password");
  const { cookie } = await signIn(email, "first-password");

  expect((await deleteAccount(cookie)).body.code).toBe("PASSWORD_REQUIRED");
  expect((await deleteAccount(cookie, "wrong-password")).body.code).toBe(
    "INVALID_PASSWORD",
  );
  expect(await isSignedIn(cookie)).toBe(true);

  const id = await userId(cookie);
  expect((await deleteAccount(cookie, "first-password")).status).toBe(200);
  expect(await isSignedIn(cookie)).toBe(false);
  expect((await signIn(email, "first-password")).status).toBe(401);

  // The same email again is someone unrelated.
  await signUp(email, "second-password");
  await call(linkIn(emailsTo(email).at(-1)!));
  const again = await signIn(email, "second-password");
  expect(await userId(again.cookie)).not.toBe(id);
});

test.concurrent(
  "someone who only uses Google signs in again to delete their account",
  async () => {
    const profile = googleProfile(newEmail());
    const { cookie } = await signInWithGoogle(profile);
    await getDatabase()
      .update(session)
      .set({ createdAt: new Date(Date.now() - 11 * 60_000) })
      .where(eq(session.userId, await userId(cookie)));
    expect((await deleteAccount(cookie)).body.code).toBe("SESSION_EXPIRED");
    expect(await isSignedIn(cookie)).toBe(true);

    const again = await signInWithGoogle(profile);
    expect((await deleteAccount(again.cookie)).status).toBe(200);
    // The older session is gone too.
    expect(await isSignedIn(cookie)).toBe(false);
  },
);

test.concurrent(
  "the only Owner of a Workspace keeps their account",
  async () => {
    const email = await verifiedUser("first-password");
    const { cookie } = await signIn(email, "first-password");
    await createWorkspace(
      { id: await userId(cookie) },
      { name: "Garden Club", linkName: newLinkName() },
    );
    expect(await deleteAccount(cookie, "first-password")).toMatchObject({
      status: 403,
      body: {
        code: "ACCOUNT_NEEDED",
        message:
          "You're the only Owner of Garden Club. Make someone else an Owner, or delete it first.",
      },
    });
    expect(await isSignedIn(cookie)).toBe(true);
  },
);
