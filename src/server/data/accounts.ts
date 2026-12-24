import {
  and,
  asc,
  eq,
  notExists,
  or,
  sql,
  TransactionRollbackError,
} from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";

import {
  account,
  invitation,
  member,
  organization,
  user,
  verification,
} from "../db/auth-schema.ts";
import { getDatabase } from "../db/index.ts";
import { task } from "../db/schema.ts";
import { type Caller, lockWorkspace, type Transaction } from "./membership.ts";
import { Refusal } from "./refusal.ts";
import { forgetRecipient } from "./sent-invitations.ts";

type Place = { name: string; linkName: string };

/** The Workspaces that would have no Owner without this User, by name. */
function onlyOwnerOf(
  userId: string,
  db: ReturnType<typeof getDatabase> | Transaction,
): Promise<Place[]> {
  const other = alias(member, "other");
  return db
    .select({ name: organization.name, linkName: organization.slug })
    .from(member)
    .innerJoin(organization, eq(organization.id, member.organizationId))
    .where(
      and(
        eq(member.userId, userId),
        eq(member.role, "owner"),
        notExists(
          db
            .select()
            .from(other)
            .where(
              and(
                eq(other.organizationId, member.organizationId),
                eq(other.role, "owner"),
                sql`${other.userId} <> ${userId}`,
              ),
            ),
        ),
      ),
    )
    .orderBy(asc(organization.name), asc(organization.slug));
}

/** What the caller needs to know before they delete their account. */
export async function getAccount(
  caller: Caller,
): Promise<{ hasPassword: boolean; onlyOwnerOf: Place[] }> {
  const [hasPassword, places] = await Promise.all([
    usesPassword(caller),
    onlyOwnerOf(caller.id, getDatabase()),
  ]);
  return { hasPassword, onlyOwnerOf: places };
}

/** Whether the caller can sign in with a password, and not only with Google. */
export async function usesPassword(caller: Caller): Promise<boolean> {
  const found = await getDatabase().$count(
    account,
    and(eq(account.userId, caller.id), eq(account.providerId, "credential")),
  );
  return found > 0;
}

/**
 * Deletes the caller's account and everything personal about them. What they
 * did stays, by "Deleted User". Only Better Auth calls this, once it knows that
 * it's really them.
 */
export async function deleteAccount(caller: {
  id: string;
  email: string;
}): Promise<void> {
  for (;;) {
    try {
      return await getDatabase().transaction((tx) => tryToDelete(tx, caller));
    } catch (error) {
      // They joined another Workspace meanwhile, so that one counts too.
      if (!(error instanceof TransactionRollbackError)) throw error;
    }
  }
}

/** Rolls back if they joined another Workspace meanwhile. */
async function tryToDelete(
  tx: Transaction,
  { id, email }: { id: string; email: string },
): Promise<void> {
  const memberships = () =>
    tx
      .select({ workspaceId: member.organizationId })
      .from(member)
      .where(eq(member.userId, id))
      .orderBy(asc(member.organizationId));

  // From here on nobody's Role changes there.
  for (const { workspaceId } of await memberships()) {
    await lockWorkspace(tx, workspaceId);
  }
  const places = await onlyOwnerOf(id, tx);
  if (places.length > 0) {
    const names = new Intl.ListFormat("en").format(
      places.map(({ name }) => name),
    );
    throw new Refusal(
      "not allowed",
      `You're the only Owner of ${names}. Make someone else an Owner, or delete ${places.length === 1 ? "it" : "them"} first.`,
    );
  }

  // In this order, because it waits for anyone assigning them a Task now, and
  // for anyone else changing their Tasks. Then nobody can get in the way.
  await tx.delete(member).where(eq(member.userId, id));
  await tx
    .update(task)
    .set({ assigneeId: null })
    .where(eq(task.assigneeId, id));
  await tx.select().from(user).where(eq(user.id, id)).for("update");
  if ((await memberships()).length > 0) tx.rollback();

  await tx
    .delete(invitation)
    .where(eq(sql`lower(${invitation.email})`, email.toLowerCase()));
  await forgetRecipient(tx, email);
  await tx
    .delete(verification)
    .where(
      or(
        eq(verification.value, id),
        sql`position(${email.toLowerCase()} in lower(${verification.identifier} || ' ' || ${verification.value})) > 0`,
      ),
    );
  // Those they invited can still join. An Owner now counts as who invited them.
  await tx
    .update(invitation)
    .set({
      inviterId: sql`(
        select ${member.userId} from ${member}
        where ${member.organizationId} = ${invitation.organizationId}
          and ${member.role} = 'owner'
        order by ${member.createdAt}, ${member.id} limit 1
      )`,
    })
    .where(eq(invitation.inviterId, id));
  // The rest follows from this: their sessions, sign-ins and Notifications are
  // deleted, and links to them are cleared.
  await tx.delete(user).where(eq(user.id, id));
}
