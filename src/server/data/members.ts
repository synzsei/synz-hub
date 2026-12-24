import { and, asc, eq } from "drizzle-orm";
import type { NodePgDatabase } from "drizzle-orm/node-postgres";

import type { Role } from "../../lib/permissions.ts";
import { member, user } from "../db/auth-schema.ts";
import { getDatabase } from "../db/index.ts";
import { checkedRole } from "./input.ts";
import {
  byName,
  type Caller,
  changeMembership,
  requireManager,
  requireMember,
  type Transaction,
} from "./membership.ts";
import { Refusal } from "./refusal.ts";
import { countOpenTasks, unassignOpenTasks } from "./task-changes.ts";

/** A Member as the others in the Workspace see them. */
export type Member = {
  userId: string;
  name: string;
  email: string;
  role: Role;
  /** How many Tasks are unassigned if they leave or are removed. */
  openTasks: number;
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
      openTasks: countOpenTasks(member.organizationId, member.userId),
    })
    .from(member)
    .innerJoin(user, eq(user.id, member.userId))
    .where(eq(member.organizationId, workspaceId))
    .orderBy(byName, asc(user.email));
}

/** Everyone in the Workspace, by name. */
export async function listMembers(
  caller: Caller,
  linkName: string,
): Promise<Member[]> {
  const { id } = await requireMember(caller, linkName);
  return membersOf(id);
}

/** Refuses to leave the Workspace without an Owner. */
function requireAnotherOwner(
  members: Member[],
  target: Member,
  advice = "Make someone else an Owner first.",
) {
  const isOnlyOwner =
    target.role === "owner" &&
    members.filter(({ role }) => role === "owner").length === 1;
  if (isOnlyOwner) {
    throw new Refusal(
      "not allowed",
      `A Workspace needs at least one Owner. ${advice}`,
    );
  }
}

/** The Workspace's Members, and the one to change. */
async function findMember(
  tx: Transaction,
  workspaceId: string,
  userId: string,
) {
  const members = await membersOf(workspaceId, tx);
  const target = members.find((member) => member.userId === userId);
  if (!target) {
    throw new Refusal(
      "not found",
      "That person isn't a Member of this Workspace.",
    );
  }
  return { members, target };
}

/** A Member is one User in one Workspace, whatever Better Auth's row id is. */
const isMember = (workspaceId: string, userId: string) =>
  and(eq(member.organizationId, workspaceId), eq(member.userId, userId));

/** Gives a Member another Role. */
export async function changeRole(
  caller: Caller,
  linkName: string,
  userId: string,
  input: { role?: unknown },
): Promise<void> {
  await changeMembership(caller, linkName, async (tx, workspace) => {
    requireManager(workspace.role);
    const role = checkedRole(input.role);
    const { members, target } = await findMember(tx, workspace.id, userId);
    requireManager(workspace.role, target.role, role);
    if (role !== "owner") requireAnotherOwner(members, target);

    await tx
      .update(member)
      .set({ role })
      .where(isMember(workspace.id, target.userId));
  });
}

/**
 * Takes a Member out of the Workspace. Callers can always remove themselves,
 * which is how they leave. Their open Tasks become unassigned.
 */
export async function removeMember(
  caller: Caller,
  linkName: string,
  userId: string,
): Promise<void> {
  await changeMembership(caller, linkName, async (tx, workspace) => {
    const isLeaving = userId === caller.id;
    if (!isLeaving) requireManager(workspace.role);
    const { members, target } = await findMember(tx, workspace.id, userId);
    if (!isLeaving) requireManager(workspace.role, target.role);
    requireAnotherOwner(
      members,
      target,
      "Make someone else an Owner first, or delete the Workspace.",
    );

    // In this order, because it waits for anyone assigning them a Task now.
    await tx.delete(member).where(isMember(workspace.id, target.userId));
    await unassignOpenTasks(tx, caller, workspace.id, target.userId);
  });
}
