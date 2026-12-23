import { waitUntil } from "@vercel/functions";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { APIError, createAuthMiddleware } from "better-auth/api";
import { and, eq } from "drizzle-orm";

import {
  EMAIL_UNAVAILABLE,
  PASSWORD_MAX_LENGTH,
  PASSWORD_MIN_LENGTH,
} from "../../lib/auth-rules.ts";
import * as authSchema from "../db/auth-schema.ts";
import { getDatabase } from "../db/index.ts";
import { canSendEmail, sendEmail } from "../email.ts";
import {
  alreadyRegisteredEmail,
  passwordResetEmail,
  verificationEmail,
} from "./emails.ts";

const ONE_HOUR = 60 * 60;

/** Requests that are pointless, or leave a User stuck, if email doesn't work. */
const NEEDS_EMAIL = [
  "/sign-up/email",
  "/send-verification-email",
  "/request-password-reset",
];

/** Vercel gives each preview two addresses: one per branch, one per deploy. */
function addresses(): [string, ...string[]] {
  if (process.env.BETTER_AUTH_URL) return [process.env.BETTER_AUTH_URL];
  const previews = [process.env.VERCEL_BRANCH_URL, process.env.VERCEL_URL]
    .filter((host) => host !== undefined)
    .map((host) => `https://${host}`);
  const [first = "http://localhost:3000", ...rest] = previews;
  return [first, ...rest];
}

function createAuth() {
  const [appUrl, ...otherUrls] = addresses();
  const database = getDatabase();

  return betterAuth({
    appName: "Synz Hub",
    baseURL: appUrl,
    trustedOrigins: otherUrls,
    database: drizzleAdapter(database, {
      provider: "pg",
      schema: authSchema,
      transaction: true,
    }),
    advanced: {
      database: { generateId: "uuid" },
      // Already the default, except in tests, where Better Auth skips both.
      disableOriginCheck: false,
      disableCSRFCheck: false,
      // Reply before the email is sent, so timing doesn't reveal who has an
      // account. Vercel keeps the function alive until it's done.
      backgroundTasks: { handler: waitUntil },
    },
    // Counted in the database, because each server has its own memory.
    rateLimit: { storage: "database" },
    emailAndPassword: {
      enabled: true,
      requireEmailVerification: true,
      minPasswordLength: PASSWORD_MIN_LENGTH,
      maxPasswordLength: PASSWORD_MAX_LENGTH,
      resetPasswordTokenExpiresIn: ONE_HOUR,
      revokeSessionsOnPasswordReset: true,
      sendResetPassword: ({ user, url }) =>
        sendEmail(passwordResetEmail(user, url)),
      onExistingUserSignUp: ({ user }) =>
        sendEmail(alreadyRegisteredEmail(user, appUrl)),
    },
    emailVerification: {
      expiresIn: ONE_HOUR,
      autoSignInAfterVerification: true,
      sendVerificationEmail: ({ user, url }) =>
        sendEmail(verificationEmail(user, url)),
    },
    hooks: {
      before: createAuthMiddleware(async (ctx) => {
        if (NEEDS_EMAIL.includes(ctx.path) && !canSendEmail()) {
          console.error("Set RESEND_API_KEY and EMAIL_FROM to send email.");
          throw new APIError("SERVICE_UNAVAILABLE", EMAIL_UNAVAILABLE);
        }

        // Signing up again with an unverified email starts over. Links in
        // earlier emails belong to the deleted User and stop working, so a
        // link can only ever activate the password from its own sign-up.
        // Otherwise someone could sign up with your email first, and keep
        // their password on the account once you verified it.
        if (
          ctx.path === "/sign-up/email" &&
          typeof ctx.body?.email === "string"
        ) {
          await database
            .delete(authSchema.user)
            .where(
              and(
                eq(authSchema.user.email, ctx.body.email.toLowerCase()),
                eq(authSchema.user.emailVerified, false),
              ),
            );
        }
      }),
    },
  });
}

const store = globalThis as typeof globalThis & {
  auth?: ReturnType<typeof createAuth>;
};

/** Created on first use, so building needs no database or secrets. */
export function getAuth() {
  return (store.auth ??= createAuth());
}
