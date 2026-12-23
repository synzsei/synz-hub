import { and, eq } from "drizzle-orm";

import { isLinkName, type Role } from "../../lib/workspace-rules.ts";
import { member, organization } from "../db/auth-schema.ts";
import { getDatabase } from "../db/index.ts";
import { Refusal } from "./refusal.ts";

/** The signed-in User, as far as the data layer needs to know them. */
export type Caller = { id: string };

/** A Workspace as one of its Members sees it, with that Member's own Role. */
export type Workspace = {
  id: string;
  name: string;
  linkName: string;
  role: Role;
};

export const workspaceFields = {
  id: organization.id,
  name: organization.name,
  linkName: organization.slug,
  role: member.role,
};

/**
 * Every data layer function calls this before anything else, except the two
 * with no Workspace yet: creating one, and listing the caller's own. It finds the
 * Workspace through the caller's membership, so one they don't belong to can't
 * be told apart from one that doesn't exist.
 */
export async function requireMember(
  caller: Caller,
  linkName: string,
): Promise<Workspace> {
  const notFound = new Refusal("not found", "Workspace not found.");
  if (!isLinkName(linkName)) throw notFound;

  const [workspace] = await getDatabase()
    .select(workspaceFields)
    .from(organization)
    .innerJoin(member, eq(member.organizationId, organization.id))
    .where(and(eq(organization.slug, linkName), eq(member.userId, caller.id)));
  if (!workspace) throw notFound;
  return workspace;
}
