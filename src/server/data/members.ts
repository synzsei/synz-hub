import { and, asc, eq, sql } from "drizzle-orm";
import type { NodePgDatabase } from "drizzle-orm/node-postgres";

import { manageableRoles, type Role, roles } from "../../lib/permissions.ts";
import { member, user } from "../db/auth-schema.ts";
import { getDatabase } from "../db/index.ts";
import {
  type Caller,
  changeMembership,
  requireMember,
  type Transaction,
} from "./membership.ts";
import { Refusal } from "./refusal.ts";

/** A Member as the others in the Workspace see them. */
export type Member = {
  userId: string;
  name: string;
  email: string;
  role: Role;
};

function membersOf(
  workspaceId: string,
  db: NodePgDatabase | Transaction = getDatabase(),
): Promise<Member[]> {
  return db
    .select({
      userId: user.id,
      name: user.name,
      email: user.email,
      role: member.role,
    })
    .from(member)
    .innerJoin(user, eq(user.id, member.userId))
    .where(eq(member.organizationId, workspaceId))
    .orderBy(asc(sql`lower(${user.name})`), asc(user.email));
}

/** Everyone in the Workspace, by name. */
export async function listMembers(
  caller: Caller,
  linkName: string,
): Promise<Member[]> {
  const { id } = await requireMember(caller, linkName);
  return membersOf(id);
}

/** Refuses callers who can't manage Members, or not those with these Roles. */
function requireManager(caller: Role, ...managed: Role[]) {
  const allowed = manageableRoles(caller);
  if (allowed.length > 0 && managed.every((role) => allowed.includes(role))) {
    return;
  }
  throw new Refusal(
    "not allowed",
    allowed.length === 0
      ? "Only Admins and Owners can manage Members."
      : "Only Owners can make someone an Owner or change one.",
  );
}

/** Refuses to take away the Role of the only Owner. */
function requireAnotherOwner(members: Member[], target: Member) {
  const isOnlyOwner =
    target.role === "owner" &&
    members.filter(({ role }) => role === "owner").length === 1;
  if (isOnlyOwner) {
    throw new Refusal(
      "not allowed",
      "A Workspace needs at least one Owner. Make someone else an Owner first.",
    );
  }
}

/** Gives a Member another Role. */
export async function changeRole(
  caller: Caller,
  linkName: string,
  userId: string,
  input: { role?: unknown },
): Promise<void> {
  await changeMembership(caller, linkName, async (tx, workspace) => {
    requireManager(workspace.role);
    const role = roles.find((role) => role === input.role);
    if (!role) {
      throw new Refusal("invalid", "Choose Owner, Admin or Contributor.");
    }

    const members = await membersOf(workspace.id, tx);
    const target = members.find((member) => member.userId === userId);
    if (!target) {
      throw new Refusal(
        "not found",
        "That person isn't a Member of this Workspace.",
      );
    }
    requireManager(workspace.role, target.role, role);
    if (role !== "owner") requireAnotherOwner(members, target);

    await tx
      .update(member)
      .set({ role })
      .where(
        and(
          eq(member.organizationId, workspace.id),
          eq(member.userId, target.userId),
        ),
      );
  });
}
