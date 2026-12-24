import { and, eq, type SQL } from "drizzle-orm";
import type { NodePgDatabase } from "drizzle-orm/node-postgres";

import type { Role } from "../../lib/permissions.ts";
import { isLinkName } from "../../lib/workspace-rules.ts";
import { member, organization } from "../db/auth-schema.ts";
import { getDatabase } from "../db/index.ts";
import { Refusal } from "./refusal.ts";

/** Queries sent through this are saved together or not at all. */
export type Transaction = Parameters<
  Parameters<NodePgDatabase["transaction"]>[0]
>[0];

/** The signed-in User, as far as the data layer needs to know them. */
export type Caller = { id: string };

/** A Workspace as one of its Members sees it, with that Member's own Role. */
export type Workspace = {
  id: string;
  name: string;
  linkName: string;
  role: Role;
};

/** Selects from the Workspaces the caller belongs to, never any others. */
export function workspacesOf(
  caller: Caller,
  condition?: SQL,
  db: NodePgDatabase | Transaction = getDatabase(),
) {
  return db
    .select({
      id: organization.id,
      name: organization.name,
      linkName: organization.slug,
      role: member.role,
    })
    .from(organization)
    .innerJoin(member, eq(member.organizationId, organization.id))
    .where(and(eq(member.userId, caller.id), condition));
}

/**
 * Every data layer function calls this before anything else, except the two
 * with no Workspace yet: creating one, and listing the caller's own. It finds the
 * Workspace through the caller's membership, so one they don't belong to can't
 * be told apart from one that doesn't exist.
 */
export async function requireMember(
  caller: Caller,
  linkName: string,
  db?: Transaction,
): Promise<Workspace> {
  const notFound = new Refusal("not found", "Workspace not found.");
  if (!isLinkName(linkName)) throw notFound;

  const [workspace] = await workspacesOf(
    caller,
    eq(organization.slug, linkName),
    db,
  );
  if (!workspace) throw notFound;
  return workspace;
}

/**
 * Like `requireMember`, for changes that depend on who the Members are, such as
 * keeping at least one Owner. Only one such change runs in a Workspace at a
 * time, so what `change` reads through `tx` is still true when it writes.
 */
export async function changeMembership<T>(
  caller: Caller,
  linkName: string,
  change: (tx: Transaction, workspace: Workspace) => Promise<T>,
): Promise<T> {
  const { id } = await requireMember(caller, linkName);
  return getDatabase().transaction(async (tx) => {
    await tx
      .select({ id: organization.id })
      .from(organization)
      .where(eq(organization.id, id))
      .for("no key update");
    // While waiting for its turn, the caller may have lost their Role.
    return change(tx, await requireMember(caller, linkName, tx));
  });
}
