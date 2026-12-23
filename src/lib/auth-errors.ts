import {
  EMAIL_UNAVAILABLE,
  PASSWORD_MAX_LENGTH,
  PASSWORD_MIN_LENGTH,
} from "./auth-rules";

type AuthError = { code?: string; status?: number };

const MESSAGES: Record<string, string> = {
  INVALID_EMAIL_OR_PASSWORD: "That email and password don't match.",
  INVALID_EMAIL: "Enter a valid email address.",
  PASSWORD_TOO_SHORT: `Use at least ${PASSWORD_MIN_LENGTH} characters for your password.`,
  PASSWORD_TOO_LONG: `Use at most ${PASSWORD_MAX_LENGTH} characters for your password.`,
  INVALID_TOKEN:
    "This link has expired or was already used. Ask for a new one.",
  [EMAIL_UNAVAILABLE.code]: EMAIL_UNAVAILABLE.message,
};

const EMAIL_NOT_VERIFIED_BY_GOOGLE =
  "Google hasn't verified that email address. Use your email and a password instead.";

/** Reasons Google sign-in can fail, as they appear in the sign-in address. */
const GOOGLE_MESSAGES: Record<string, string> = {
  access_denied:
    "You canceled signing in with Google. Try again, or use your email.",
  email_not_verified: EMAIL_NOT_VERIFIED_BY_GOOGLE,
  // The same problem, when the email already belongs to a User.
  account_not_linked: EMAIL_NOT_VERIFIED_BY_GOOGLE,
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
  return (
    MESSAGES[error.code ?? ""] ?? "Something went wrong. Please try again."
  );
}
