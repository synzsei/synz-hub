// Shared by the server and the forms, so they always agree.

export const INVITATION_DAYS = 7;
/**
 * How many emails with Invitations one User can send in 24 hours, and how many
 * all Members of one Workspace can send together.
 */
export const MAX_EMAILS_A_DAY = 30;
/** How many of those can go to the same address. */
export const MAX_EMAILS_TO_ONE = 3;
export const EMAIL_MAX_LENGTH = 254;

/** What's wrong with an email address, or null if it could exist. */
export function emailProblem(email: string): string | null {
  const isEmail = /^[^\s@\p{Cc}]+@[^\s@\p{Cc}]+\.[^\s@\p{Cc}]+$/u.test(email);
  return isEmail && email.length <= EMAIL_MAX_LENGTH
    ? null
    : "Enter a valid email address.";
}
