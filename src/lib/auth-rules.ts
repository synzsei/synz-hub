// Shared by the server and the forms, so they always agree.

export const PASSWORD_MIN_LENGTH = 8;
export const PASSWORD_MAX_LENGTH = 128;

export const EMAIL_UNAVAILABLE = {
  code: "EMAIL_UNAVAILABLE",
  message: "Synz Hub can't send email yet, so this isn't available right now.",
};

/** Why a Google sign-in was refused, as it appears in the sign-in address. */
export const GOOGLE_EMAIL_NOT_VERIFIED = "email_not_verified";
