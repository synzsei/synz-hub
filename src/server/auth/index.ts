import { waitUntil } from "@vercel/functions";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import {
  APIError,
  createAuthMiddleware,
  getSessionFromCtx,
  isAPIError,
} from "better-auth/api";
import { organization } from "better-auth/plugins/organization";
import { and, eq } from "drizzle-orm";

import {
  ACCOUNT_NEEDED,
  EMAIL_UNAVAILABLE,
  FRESH_MINUTES,
  GOOGLE_EMAIL_NOT_VERIFIED,
  PASSWORD_MAX_LENGTH,
  PASSWORD_MIN_LENGTH,
  PASSWORD_REQUIRED,
} from "../../lib/auth-rules.ts";
import { appUrls } from "../app-url.ts";
import { deleteAccount, usesPassword } from "../data/accounts.ts";
import { Refusal } from "../data/refusal.ts";
import * as authSchema from "../db/auth-schema.ts";
import { getDatabase } from "../db/index.ts";
import { canSendEmail, sendEmail } from "../email.ts";
import { reportProblem } from "../report-problem.ts";
import {
  alreadyRegisteredEmail,
  passwordResetEmail,
  verificationEmail,
} from "./emails.ts";
import { googleKeys } from "./google.ts";

const ONE_HOUR = 60 * 60;

/** Requests that are pointless, or leave a User stuck, if email doesn't work. */
const NEEDS_EMAIL = [
  "/sign-up/email",
  "/send-verification-email",
  "/request-password-reset",
];

function createAuth() {
  const [appUrl, ...otherUrls] = appUrls();
  const database = getDatabase();
  const google = googleKeys();

  // Signing up again, or signing in with Google, replaces a User whose email
  // was never verified. Links in earlier emails belong to the deleted User and
  // stop working, so a link can only ever activate the password from its own
  // sign-up. Otherwise someone could sign up with your email first, and still
  // get in with their password once you verified it.
  const deleteUnverifiedUser = (email: string) =>
    database
      .delete(authSchema.user)
      .where(
        and(
          eq(authSchema.user.email, email.toLowerCase()),
          eq(authSchema.user.emailVerified, false),
        ),
      );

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
    rateLimit: {
      storage: "database",
      // Someone at an unlocked computer could guess passwords here too.
      customRules: { "/delete-user": { window: 60, max: 5 } },
    },
    // Only deleting an account asks for this.
    session: { freshAge: FRESH_MINUTES * 60 },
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
    socialProviders: google
      ? {
          google: {
            ...google,
            // Otherwise Google silently reuses the account from last time.
            prompt: "select_account",
            // Better Auth would refuse to sign in while someone else's
            // unfinished sign-up holds this email. This runs once Google has
            // confirmed who it is, and before Better Auth looks for a User.
            mapProfileToUser: async (profile) => {
              if (profile.email_verified) {
                await deleteUnverifiedUser(profile.email);
              }
              return {};
            },
          },
        }
      : {},
    user: {
      deleteUser: {
        enabled: true,
        // This deletes the User itself too, all in one go. Better Auth then
        // finds nothing left to delete, and clears the cookies.
        beforeDelete: async (user) => {
          await deleteAccount(user).catch((error) => {
            if (!(error instanceof Refusal)) throw error;
            throw new APIError("FORBIDDEN", {
              code: ACCOUNT_NEEDED,
              message: error.message,
            });
          });
        },
      },
      // Google can vouch for a person without having checked their email. Such
      // a User could wait for the email's owner to verify it, then get in.
      validateUserInfo: ({ user, source }) => {
        if (
          source.oauth &&
          source.action !== "sign-in" &&
          !user.emailVerified
        ) {
          return { error: GOOGLE_EMAIL_NOT_VERIFIED };
        }
      },
    },
    // Workspaces, Members and Invitations. The data layer looks after them, so
    // the hook below refuses the plugin's own endpoints to the browser.
    plugins: [organization()],
    // Where failed Google sign-ins go if we don't know where they started.
    onAPIError: {
      errorURL: `${appUrl}/sign-in`,
      // Better Auth answers for these itself, so nothing else would hear of
      // them. Refusals, such as a wrong password, aren't errors.
      onError: (error) => {
        if (isAPIError(error) && error.statusCode < 500) return;
        reportProblem("Sign-in failed:", error);
      },
    },
    hooks: {
      before: createAuthMiddleware(async (ctx) => {
        // Calls from our own server have no request.
        if (ctx.request && ctx.path.startsWith("/organization/")) {
          throw new APIError("NOT_FOUND");
        }

        if (NEEDS_EMAIL.includes(ctx.path) && !canSendEmail()) {
          console.error("Set RESEND_API_KEY and EMAIL_FROM to send email.");
          throw new APIError("SERVICE_UNAVAILABLE", EMAIL_UNAVAILABLE);
        }

        if (ctx.path === "/delete-user" && !ctx.body?.password) {
          // Better Auth would accept a recent sign-in from anyone.
          const session = await getSessionFromCtx(ctx);
          if (session && (await usesPassword(session.user))) {
            throw new APIError("BAD_REQUEST", PASSWORD_REQUIRED);
          }
        }

        if (
          ctx.path === "/sign-up/email" &&
          typeof ctx.body?.email === "string"
        ) {
          await deleteUnverifiedUser(ctx.body.email);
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
