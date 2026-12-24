import {
  ACCOUNT_NEEDED,
  EMAIL_UNAVAILABLE,
  FRESH_MINUTES,
  GOOGLE_EMAIL_NOT_VERIFIED,
  PASSWORD_MAX_LENGTH,
  PASSWORD_MIN_LENGTH,
  PASSWORD_REQUIRED,
} from "./auth-rules";

type AuthError = { code?: string; status?: number; message?: string };

const MESSAGES: Record<string, string> = {
  INVALID_EMAIL_OR_PASSWORD: "That email and password don't match.",
  INVALID_PASSWORD: "That isn't your password.",
  [PASSWORD_REQUIRED.code]: PASSWORD_REQUIRED.message,
  SESSION_EXPIRED: `It's more than ${FRESH_MINUTES} minutes ago that you confirmed it's you. Load this page again to start over.`,
  INVALID_EMAIL: "Enter a valid email address.",
  PASSWORD_TOO_SHORT: `Use at least ${PASSWORD_MIN_LENGTH} characters for your password.`,
  PASSWORD_TOO_LONG: `Use at most ${PASSWORD_MAX_LENGTH} characters for your password.`,
  INVALID_TOKEN:
    "This link has expired or was already used. Ask for a new one.",
  [EMAIL_UNAVAILABLE.code]: EMAIL_UNAVAILABLE.message,
};

const NOT_VERIFIED_MESSAGE =
  "Google hasn't verified that email address. Use your email and a password instead.";

/** Reasons Google sign-in can fail, as they appear in the sign-in address. */
const GOOGLE_MESSAGES: Record<string, string> = {
  access_denied:
    "You canceled signing in with Google. Try again, or use your email.",
  [GOOGLE_EMAIL_NOT_VERIFIED]: NOT_VERIFIED_MESSAGE,
  // The same problem, when the email already belongs to a User.
  account_not_linked: NOT_VERIFIED_MESSAGE,
  // Better Auth allows five minutes. A second try in another tab also ends
  // the first one.
  state_mismatch: "Signing in with Google took too long. Please try again.",
};

/** Anything can be typed in the address bar, so unknown codes aren't shown. */
export function googleErrorMessage(code: string): string {
  return Object.hasOwn(GOOGLE_MESSAGES, code)
    ? GOOGLE_MESSAGES[code]
    : "Couldn't sign you in with Google. Please try again.";
}

export function authErrorMessage(error: AuthError): string {
  if (error.status === 429) {
    return "Too many tries. Wait a minute, then try again.";
  }
  if (error.code === ACCOUNT_NEEDED && error.message) return error.message;
  return (
    MESSAGES[error.code ?? ""] ?? "Something went wrong. Please try again."
  );
}
