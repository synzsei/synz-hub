import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";

import { safeReturnPath, withReturnPath } from "@/lib/return-path";

import { getAuth } from "./index";

export type CurrentUser = { id: string; name: string; email: string };

/** The signed-in User, checked against the database, or null. */
export const getCurrentUser = cache(async (): Promise<CurrentUser | null> => {
  // Wait for the request first. Pages are prerendered during the build, which
  // stops here, before anything needs a database.
  const requestHeaders = await headers();
  const session = await getAuth().api.getSession({
    headers: requestHeaders,
    // Pages can't set cookies, so extending the session here would leave the
    // cookie behind. SessionRefresh does it from the browser instead.
    query: { disableRefresh: true },
  });
  if (!session) return null;
  const { id, name, email } = session.user;
  return { id, name, email };
});

/** The signed-in User. Sends everyone else to sign in, then back here. */
export async function requireUser(): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (user) return user;
  const path = (await headers()).get("x-return-path") ?? undefined;
  redirect(withReturnPath("/sign-in", safeReturnPath(path)));
}
