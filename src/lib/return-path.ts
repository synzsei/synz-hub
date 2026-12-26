/**
 * Where to go after signing in. The value comes from the address bar, so only
 * paths inside the app are allowed. Anything else could send someone to a fake
 * site right after they sign in.
 */
export function safeReturnPath(value: string | string[] | undefined): string {
  if (typeof value !== "string" || !value.startsWith("/")) return "/";
  const base = "http://app.invalid";
  try {
    const url = new URL(value, base);
    if (url.origin !== base || url.pathname.startsWith("//")) return "/";
    return `${url.pathname}${url.search}${url.hash}`;
  } catch {
    return "/";
  }
}

/**
 * Where to go once an email is verified, without being signed in. That's when
 * the link is opened a second time, which verifies nothing new.
 */
export function signInOnceVerified(returnPath: string): string {
  const query = new URLSearchParams({ message: "email-verified" });
  if (returnPath !== "/") query.set("next", returnPath);
  return `/sign-in?${query}`;
}

/** Adds the return path to an address, leaving it out when it's just the home page. */
export function withReturnPath(path: string, returnPath: string): string {
  if (returnPath === "/") return path;
  return `${path}?next=${encodeURIComponent(returnPath)}`;
}
