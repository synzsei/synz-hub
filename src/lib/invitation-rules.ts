// Shared by the server and the forms, so they always agree.

export const INVITATION_DAYS = 7;
export const EMAIL_MAX_LENGTH = 254;

/** What's wrong with an email address, or null if it could exist. */
export function emailProblem(email: string): string | null {
  const isEmail = /^[^\s@\p{Cc}]+@[^\s@\p{Cc}]+\.[^\s@\p{Cc}]+$/u.test(email);
  return isEmail && email.length <= EMAIL_MAX_LENGTH
    ? null
    : "Enter a valid email address.";
}
