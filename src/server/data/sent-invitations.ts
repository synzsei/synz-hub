import { createHash } from "node:crypto";

import { eq, inArray, or, sql } from "drizzle-orm";

import {
  MAX_EMAILS_A_DAY,
  MAX_EMAILS_TO_ONE,
} from "../../lib/invitation-rules.ts";
import { user } from "../db/auth-schema.ts";
import { sentInvitation } from "../db/schema.ts";
import type { Caller, Transaction } from "./membership.ts";
import { Refusal } from "./refusal.ts";

/** Enough to recognize an address again, but not to read it. */
const recipientOf = (email: string) =>
  createHash("sha256").update(email.toLowerCase()).digest("hex");

/**
 * Counts an email with an Invitation that's about to be sent, or refuses if
 * there were too many. Failed ones count too, because the email service may
 * have got them. Only in a transaction that locked the Workspace.
 */
export async function countEmail(
  tx: Transaction,
  caller: Caller,
  { email, workspaceId }: { email: string; workspaceId: string },
): Promise<void> {
  // The caller could be inviting people to two Workspaces at once.
  await tx
    .select({ id: user.id })
    .from(user)
    .where(eq(user.id, caller.id))
    .for("no key update");
  await tx.delete(sentInvitation).where(
    inArray(
      sentInvitation.id,
      tx
        .select({ id: sentInvitation.id })
        .from(sentInvitation)
        .where(sql`${sentInvitation.sentAt} < now() - interval '24 hours'`)
        .for("update", { skipLocked: true }),
    ),
  );

  const byCaller = eq(sentInvitation.senderId, caller.id);
  const fromHere = eq(sentInvitation.workspaceId, workspaceId);
  const recipient = recipientOf(email);
  const toThem = eq(sentInvitation.recipient, recipient);
  const [sent] = await tx
    .select({
      byCaller: sql<number>`(count(*) filter (where ${byCaller}))::int`,
      fromHere: sql<number>`(count(*) filter (where ${fromHere}))::int`,
      toThem: sql<number>`(count(*) filter (where ${toThem}))::int`,
    })
    .from(sentInvitation)
    .where(or(byCaller, fromHere));
  if (sent.toThem >= MAX_EMAILS_TO_ONE) {
    throw new Refusal(
      "not allowed",
      `${email} already got ${MAX_EMAILS_TO_ONE} emails in the last 24 hours. Try again tomorrow, and ask them to check their spam folder.`,
    );
  }
  if (Math.max(sent.byCaller, sent.fromHere) >= MAX_EMAILS_A_DAY) {
    throw new Refusal(
      "not allowed",
      `Only ${MAX_EMAILS_A_DAY} Invitations can be sent in 24 hours. Try again tomorrow.`,
    );
  }
  await tx
    .insert(sentInvitation)
    .values({ senderId: caller.id, workspaceId, recipient });
}

/** For someone who deletes their account. */
export async function forgetRecipient(
  tx: Transaction,
  email: string,
): Promise<void> {
  await tx
    .delete(sentInvitation)
    .where(eq(sentInvitation.recipient, recipientOf(email)));
}
