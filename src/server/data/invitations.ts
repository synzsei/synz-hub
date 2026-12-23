import { and, asc, eq, gt, lt, or, sql } from "drizzle-orm";
import type { NodePgDatabase } from "drizzle-orm/node-postgres";

import {
  emailProblem,
  INVITATION_DAYS,
  MAX_EMAILS_A_DAY,
  MAX_EMAILS_TO_ONE,
} from "../../lib/invitation-rules.ts";
import type { Role } from "../../lib/permissions.ts";
import { invitation, member, organization, user } from "../db/auth-schema.ts";
import { getDatabase } from "../db/index.ts";
import { sentInvitation } from "../db/schema.ts";
import { sendEmail } from "../email.ts";
import { checked, checkedRole, isId } from "./input.ts";
import { invitationEmail } from "./invitation-email.ts";
import {
  type Caller,
  changeMembership,
  lockWorkspace,
  requireManager,
  requireMember,
  type Transaction,
} from "./membership.ts";
import { Refusal } from "./refusal.ts";

const DAY = 24 * 60 * 60 * 1000;
const newExpiry = () => new Date(Date.now() + INVITATION_DAYS * DAY);

/** An Invitation as those who manage Members see it. */
export type PendingInvitation = {
  id: string;
  email: string;
  role: Role;
  /** Whole days until it expires, rounded up. 0 means it has expired. */
  daysLeft: number;
};

/** Better Auth lets this be empty, but `invite` always saves one. */
const invitedRole = sql<Role>`${invitation.role}`;

const isPending = eq(invitation.status, "pending");

/** Invitations nobody has accepted or canceled, including expired ones. */
export async function listInvitations(
  caller: Caller,
  linkName: string,
): Promise<PendingInvitation[]> {
  const workspace = await requireMember(caller, linkName);
  requireManager(workspace.role);
  const rows = await getDatabase()
    .select({
      id: invitation.id,
      email: invitation.email,
      role: invitedRole,
      expiresAt: invitation.expiresAt,
    })
    .from(invitation)
    .where(and(eq(invitation.organizationId, workspace.id), isPending))
    .orderBy(asc(invitation.email));
  return rows.map(({ expiresAt, ...row }) => ({
    ...row,
    daysLeft: Math.max(0, Math.ceil((expiresAt.getTime() - Date.now()) / DAY)),
  }));
}

/** Everything about an Invitation that its email or page needs. */
async function findInvitation(id: string, db: NodePgDatabase | Transaction) {
  if (!isId(id)) return undefined;
  const [found] = await db
    .select({
      id: invitation.id,
      email: invitation.email,
      role: invitedRole,
      status: invitation.status,
      expiresAt: invitation.expiresAt,
      workspaceId: organization.id,
      workspaceName: organization.name,
      linkName: organization.slug,
      invitedBy: user.name,
    })
    .from(invitation)
    .innerJoin(organization, eq(organization.id, invitation.organizationId))
    .innerJoin(user, eq(user.id, invitation.inviterId))
    .where(eq(invitation.id, id));
  return found;
}

type Invitation = NonNullable<Awaited<ReturnType<typeof findInvitation>>>;

/** Only once the Invitation is saved, so its link always leads somewhere. */
async function sendInvitation(invitation: Invitation) {
  try {
    await sendEmail(invitationEmail(invitation));
  } catch (error) {
    console.error("Couldn't send an Invitation:", error);
    throw new Refusal(
      "unavailable",
      "The Invitation is saved, but its email couldn't be sent. Try to resend it later.",
    );
  }
}

/** Invites someone by email. They become a Member once they accept. */
export async function invite(
  caller: Caller,
  linkName: string,
  input: { email?: unknown; role?: unknown },
): Promise<void> {
  const created = await changeMembership(
    caller,
    linkName,
    async (tx, workspace) => {
      requireManager(workspace.role);
      const role = checkedRole(input.role);
      requireManager(workspace.role, role);
      // Better Auth saves emails in lowercase too.
      const email = checked(input.email, emailProblem).toLowerCase();

      const [existing] = await tx
        .select({ id: member.id })
        .from(member)
        .innerJoin(user, eq(user.id, member.userId))
        .where(
          and(eq(member.organizationId, workspace.id), eq(user.email, email)),
        );
      if (existing) {
        throw new Refusal("invalid", `${email} is already a Member.`);
      }
      const [pending] = await tx
        .select({ id: invitation.id })
        .from(invitation)
        .where(
          and(
            eq(invitation.organizationId, workspace.id),
            eq(invitation.email, email),
            isPending,
          ),
        );
      if (pending) {
        throw new Refusal(
          "invalid",
          `There's already an Invitation for ${email}. You can resend or cancel it.`,
        );
      }

      const [{ id }] = await tx
        .insert(invitation)
        .values({
          organizationId: workspace.id,
          email,
          role,
          inviterId: caller.id,
          expiresAt: newExpiry(),
        })
        .returning({ id: invitation.id });
      const created = (await findInvitation(id, tx))!;
      await countEmail(tx, caller, created);
      return created;
    },
  );
  await sendInvitation(created);
}

/**
 * Counts an email that's about to be sent, or refuses if there were too many.
 * Failed ones count too, because the email service may have got them.
 */
async function countEmail(
  tx: Transaction,
  caller: Caller,
  {
    id,
    email,
    workspaceId,
  }: { id: string; email: string; workspaceId: string },
): Promise<void> {
  // One at a time for each User. The Workspace is locked already.
  await tx
    .select({ id: user.id })
    .from(user)
    .where(eq(user.id, caller.id))
    .for("no key update");
  const isFromHere = or(
    eq(sentInvitation.senderId, caller.id),
    eq(sentInvitation.workspaceId, workspaceId),
  );
  await tx
    .delete(sentInvitation)
    .where(
      and(
        isFromHere,
        lt(sentInvitation.sentAt, sql`now() - interval '24 hours'`),
      ),
    );
  const isTo = eq(invitation.email, email);
  const [sent] = await tx
    .select({
      byCaller: sql<number>`(count(*) filter (where ${eq(sentInvitation.senderId, caller.id)}))::int`,
      here: sql<number>`(count(*) filter (where ${eq(sentInvitation.workspaceId, workspaceId)}))::int`,
      toThem: sql<number>`(count(*) filter (where ${isTo}))::int`,
    })
    .from(sentInvitation)
    .leftJoin(invitation, eq(invitation.id, sentInvitation.invitationId))
    .where(isFromHere);
  if (sent.toThem >= MAX_EMAILS_TO_ONE) {
    throw new Refusal(
      "not allowed",
      `${email} already got ${MAX_EMAILS_TO_ONE} emails in the last 24 hours. Try again tomorrow, and ask them to check their spam folder.`,
    );
  }
  if (Math.max(sent.byCaller, sent.here) >= MAX_EMAILS_A_DAY) {
    throw new Refusal(
      "not allowed",
      `Only ${MAX_EMAILS_A_DAY} Invitations can be sent in 24 hours. Try again tomorrow.`,
    );
  }
  await tx
    .insert(sentInvitation)
    .values({ senderId: caller.id, workspaceId, invitationId: id });
}

/** Runs a change to a pending Invitation of this Workspace. */
function changeInvitation(
  caller: Caller,
  linkName: string,
  id: string,
  change: Partial<typeof invitation.$inferInsert>,
  alsoDo?: (tx: Transaction, found: Invitation) => Promise<void>,
): Promise<Invitation> {
  return changeMembership(caller, linkName, async (tx, workspace) => {
    requireManager(workspace.role);
    const found = await findInvitation(id, tx);
    if (found?.workspaceId !== workspace.id || found.status !== "pending") {
      throw new Refusal("not found", "That Invitation is no longer pending.");
    }
    requireManager(workspace.role, found.role);
    await tx.update(invitation).set(change).where(eq(invitation.id, id));
    await alsoDo?.(tx, found);
    return found;
  });
}

/** Sends the same link again and restarts its 7 days. */
export async function resendInvitation(
  caller: Caller,
  linkName: string,
  id: string,
): Promise<void> {
  await sendInvitation(
    await changeInvitation(
      caller,
      linkName,
      id,
      { expiresAt: newExpiry() },
      (tx, found) => countEmail(tx, caller, found),
    ),
  );
}

export async function cancelInvitation(
  caller: Caller,
  linkName: string,
  id: string,
): Promise<void> {
  await changeInvitation(caller, linkName, id, { status: "canceled" });
}

/** The caller's email, or null if they haven't proven it's theirs. */
async function verifiedEmail(caller: Caller, db: NodePgDatabase | Transaction) {
  const [found] = await db
    .select({ email: user.email, verified: user.emailVerified })
    .from(user)
    .where(eq(user.id, caller.id));
  return found?.verified ? found.email : null;
}

/** Finds an Invitation for the caller, or refuses with the reason to show. */
async function requireInvitation(
  caller: Caller,
  id: string,
  db: NodePgDatabase | Transaction,
): Promise<Invitation & { isMember: boolean }> {
  const found = await findInvitation(id, db);
  if (!found) {
    throw new Refusal(
      "not found",
      "This Invitation doesn't exist. Check that you opened the whole link.",
    );
  }
  // Checked first, so nobody else learns anything about it.
  if (found.email !== (await verifiedEmail(caller, db))) {
    throw new Refusal(
      "not allowed",
      "This Invitation was sent to a different email. To accept it, sign out and open the link again with that email.",
    );
  }

  const [membership] = await db
    .select({ id: member.id })
    .from(member)
    .where(
      and(
        eq(member.organizationId, found.workspaceId),
        eq(member.userId, caller.id),
      ),
    );
  if (membership) return { ...found, isMember: true };

  if (found.status === "canceled") {
    throw new Refusal("invalid", "This Invitation was canceled.");
  }
  if (found.status !== "pending") {
    throw new Refusal("invalid", "This Invitation was already used.");
  }
  if (found.expiresAt <= new Date()) {
    throw new Refusal(
      "invalid",
      `This Invitation has expired. Ask ${found.invitedBy} to send it again.`,
    );
  }
  return { ...found, isMember: false };
}

/**
 * An Invitation as the person it's for sees it. They aren't a Member yet, so
 * what lets them in is their verified email.
 */
export async function openInvitation(caller: Caller, id: string) {
  const { workspaceName, linkName, role, invitedBy, isMember } =
    await requireInvitation(caller, id, getDatabase());
  return { workspaceName, linkName, role, invitedBy, isMember };
}

/** Makes the caller a Member. Does nothing if they already are. */
export async function acceptInvitation(
  caller: Caller,
  id: string,
): Promise<{ linkName: string }> {
  const { workspaceId } = await requireInvitation(caller, id, getDatabase());
  return getDatabase().transaction(async (tx) => {
    await lockWorkspace(tx, workspaceId);
    // It may have been canceled or used while waiting.
    const found = await requireInvitation(caller, id, tx);
    if (!found.isMember) {
      await tx.insert(member).values({
        organizationId: workspaceId,
        userId: caller.id,
        role: found.role,
      });
      await tx
        .update(invitation)
        .set({ status: "accepted" })
        .where(eq(invitation.id, id));
    }
    return { linkName: found.linkName };
  });
}

/** Open Invitations to the caller's own email. */
export async function listOwnInvitations(
  caller: Caller,
): Promise<{ id: string; workspaceName: string }[]> {
  return getDatabase()
    .select({ id: invitation.id, workspaceName: organization.name })
    .from(invitation)
    .innerJoin(organization, eq(organization.id, invitation.organizationId))
    .innerJoin(user, eq(user.email, invitation.email))
    .where(
      and(
        eq(user.id, caller.id),
        eq(user.emailVerified, true),
        isPending,
        gt(invitation.expiresAt, new Date()),
      ),
    )
    .orderBy(asc(organization.name));
}
