// Shared by the server and the forms, so they always agree.

export const PASSWORD_MIN_LENGTH = 8;
export const PASSWORD_MAX_LENGTH = 128;

export const EMAIL_UNAVAILABLE = {
  code: "EMAIL_UNAVAILABLE",
  message: "Synz Hub can't send email yet, so this isn't available right now.",
};

/** Why a Google sign-in was refused, as it appears in the sign-in address. */
export const GOOGLE_EMAIL_NOT_VERIFIED = "email_not_verified";

/**
 * Someone without a password confirms who they are by signing in with Google
 * again. Deleting their account must follow within so many minutes.
 */
export const FRESH_MINUTES = 10;

/** Someone who has a password must enter it to delete their account. */
export const PASSWORD_REQUIRED = {
  code: "PASSWORD_REQUIRED",
  message: "Enter your password to delete your account.",
};
/** With a message from the data layer, which is safe to show. */
export const ACCOUNT_NEEDED = "ACCOUNT_NEEDED";
