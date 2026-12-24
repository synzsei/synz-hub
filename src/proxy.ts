import { getSessionCookie } from "better-auth/cookies";
import { type NextRequest, NextResponse } from "next/server";

import { withReturnPath } from "@/lib/return-path";

const PUBLIC_PATHS = [
  "/sign-in",
  "/sign-up",
  "/check-email",
  "/verify-email",
  "/forgot-password",
  "/reset-password",
];

/**
 * Sends visitors without a session cookie to sign in. This is only a quick
 * first check: requireUser() checks the session itself on every page.
 */
export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  if (PUBLIC_PATHS.includes(pathname) || pathname.startsWith("/invitation/")) {
    return NextResponse.next();
  }

  const returnPath = pathname + search;
  if (!getSessionCookie(request)) {
    return NextResponse.redirect(
      new URL(withReturnPath("/sign-in", returnPath), request.url),
    );
  }

  const headers = new Headers(request.headers);
  headers.set("x-return-path", returnPath);
  return NextResponse.next({ request: { headers } });
}

export const config = {
  matcher: ["/((?!api/|_next/|.*\\.(?:ico|png|svg|txt|xml)$).*)"],
};
