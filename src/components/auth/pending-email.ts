/**
 * Remembers which email is waiting to be verified, for this tab only. It stays
 * out of the address bar, which ends up in browser history and server logs.
 */
const KEY = "pending-email";

export function rememberPendingEmail(email: string) {
  try {
    sessionStorage.setItem(KEY, email);
  } catch {
    // Storage can be blocked. The next page then asks for the email instead.
  }
}

export function readPendingEmail(): string {
  try {
    return sessionStorage.getItem(KEY) ?? "";
  } catch {
    return "";
  }
}

export function forgetPendingEmail() {
  try {
    sessionStorage.removeItem(KEY);
  } catch {}
}
