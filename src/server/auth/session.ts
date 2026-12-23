import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";

import { FRESH_MINUTES } from "@/lib/auth-rules";
import { safeReturnPath, withReturnPath } from "@/lib/return-path";

import { getAuth } from "./index";

export type CurrentUser = { id: string; name: string; email: string };

/** The session, checked against the database, or null. */
const getSession = cache(async () => {
  // Wait for the request first. Pages are prerendered during the build, which
  // stops here, before anything needs a database.
  const requestHeaders = await headers();
  return getAuth().api.getSession({
    headers: requestHeaders,
    // Pages can't set cookies, so extending the session here would leave the
    // cookie behind. SessionRefresh does it from the browser instead.
    query: { disableRefresh: true },
  });
});

/** The signed-in User, or null. */
export async function getCurrentUser(): Promise<CurrentUser | null> {
  const session = await getSession();
  if (!session) return null;
  const { id, name, email } = session.user;
  return { id, name, email };
}

/** Whether they signed in a moment ago, which confirms who they are. */
export async function signedInJustNow(): Promise<boolean> {
  const session = await getSession();
  if (!session) return false;
  const age = Date.now() - session.session.createdAt.getTime();
  return age < FRESH_MINUTES * 60_000;
}

/** The signed-in User. Sends everyone else to sign in, then back here. */
export async function requireUser(): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (user) return user;
  const path = (await headers()).get("x-return-path") ?? undefined;
  redirect(withReturnPath("/sign-in", safeReturnPath(path)));
}
