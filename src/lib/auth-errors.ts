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

export function authErrorMessage(error: AuthError): string {
  if (error.status === 429) {
    return "Too many tries. Wait a minute, then try again.";
  }
  return (
    MESSAGES[error.code ?? ""] ?? "Something went wrong. Please try again."
  );
}
