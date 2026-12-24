import { eq } from "drizzle-orm";
import { beforeAll, expect, inject, test, vi } from "vitest";

import type { Role } from "@/lib/permissions";
import {
  acceptInvitation,
  cancelInvitation,
  invite,
  listInvitations,
  listOwnInvitations,
  openInvitation,
  resendInvitation,
} from "@/server/data/invitations";
import { changeRole, listMembers } from "@/server/data/members";
import { requireMember } from "@/server/data/membership";
import { createWorkspace, deleteWorkspace } from "@/server/data/workspaces";
import { getDatabase } from "@/server/db";
import { invitation, user } from "@/server/db/auth-schema";
import { sentInvitation } from "@/server/db/schema";
import type { Email } from "@/server/email";

import {
  expectNoAccess,
  newLinkName,
  newMember,
  newUser,
  newWorkspace,
  severalTimes,
} from "../../../tests/workspaces";

const sent = vi.hoisted((): Email[] => []);
vi.mock("@/server/email", async (importActual) => ({
  ...(await importActual<typeof import("@/server/email")>()),
  sendEmail: async (email: Email) => {
    if (email.to.startsWith("broken")) throw new Error("No such mailbox.");
    sent.push(email);
  },
}));

beforeAll(() => {
  vi.stubEnv("DATABASE_URL", inject("databaseUrl"));
  vi.stubEnv("BETTER_AUTH_URL", "https://hub.example");
});

const DAY = 24 * 60 * 60 * 1000;
const emailsTo = (email: string) => sent.filter(({ to }) => to === email);

/** The id in the link of the newest email to this address. */
function invitationFor(email: string): string {
  const { text } = emailsTo(email).at(-1)!;
  return text.match(/https:\/\/hub\.example\/invitation\/(\S+)/)![1];
}

/** Moves an Invitation's end, as if time had passed. */
const expire = (id: string) =>
  getDatabase()
    .update(invitation)
    .set({ expiresAt: new Date(Date.now() - 1000) })
    .where(eq(invitation.id, id));

/** A Workspace with one open Invitation, and the User it's for. */
async function invited(role: Role = "contributor") {
  const { owner, linkName } = await newWorkspace("Acme Studio");
  const guest = await newUser("Guest");
  await invite(owner, linkName, { email: guest.email, role });
  return { owner, linkName, guest, id: invitationFor(guest.email) };
}

test.concurrent(
  "an invited User joins with the Role they were given",
  async () => {
    const { owner, linkName, guest, id } = await invited("admin");
    expect(emailsTo(guest.email)).toHaveLength(1);
    expect(emailsTo(guest.email)[0].subject).toContain("Acme Studio");
    expect(await openInvitation(guest, id)).toEqual({
      workspaceName: "Acme Studio",
      linkName,
      role: "admin",
      invitedBy: "Test",
      isMember: false,
    });

    expect(await acceptInvitation(guest, id)).toEqual({ linkName });

    expect(await listMembers(guest, linkName)).toMatchObject([
      { userId: guest.id, role: "admin" },
      { userId: owner.id, role: "owner" },
    ]);
    expect(await listInvitations(owner, linkName)).toEqual([]);
  },
);

test.concurrent("pending Invitations are listed for 7 days", async () => {
  const { owner, linkName, guest, id } = await invited();
  expect(await listInvitations(owner, linkName)).toEqual([
    { id, email: guest.email, role: "contributor", daysLeft: 7 },
  ]);

  const [{ expiresAt }] = await getDatabase()
    .select({ expiresAt: invitation.expiresAt })
    .from(invitation)
    .where(eq(invitation.id, id));
  const lasts = expiresAt.getTime() - Date.now();
  expect(lasts).toBeGreaterThan(7 * DAY - 60_000);
  expect(lasts).toBeLessThanOrEqual(7 * DAY);

  await expire(id);
  expect(await listInvitations(owner, linkName)).toMatchObject([
    { id, daysLeft: 0 },
  ]);
});

test.concurrent.each<[caller: Role, role: Role, allowed: boolean]>([
  ["owner", "owner", true],
  ["owner", "contributor", true],
  ["admin", "admin", true],
  ["admin", "owner", false],
  ["contributor", "contributor", false],
])(
  "a Member who is %s inviting someone as %s: %s",
  async (callerRole, role, allowed) => {
    const { owner, linkName } = await newWorkspace();
    const caller = await newMember(owner, linkName, callerRole);
    const { email } = await newUser();
    const inviting = invite(caller, linkName, { email, role });

    if (allowed) await inviting;
    else {
      await expect(inviting).rejects.toMatchObject({ reason: "not allowed" });
    }
    expect(await listInvitations(owner, linkName)).toHaveLength(
      allowed ? 1 : 0,
    );
    expect(emailsTo(email)).toHaveLength(allowed ? 1 : 0);
  },
);

test.concurrent(
  "only an Owner can resend or cancel an Owner's Invitation, and Contributors can do neither",
  async () => {
    const { owner, linkName, guest, id } = await invited("owner");
    const admin = await newMember(owner, linkName, "admin");
    const contributor = await newMember(owner, linkName, "contributor");

    for (const caller of [admin, contributor]) {
      for (const change of [resendInvitation, cancelInvitation]) {
        await expect(change(caller, linkName, id)).rejects.toMatchObject({
          reason: "not allowed",
        });
      }
    }
    await expect(listInvitations(contributor, linkName)).rejects.toMatchObject({
      reason: "not allowed",
    });
    expect(emailsTo(guest.email)).toHaveLength(1);
    expect(await listInvitations(admin, linkName)).toHaveLength(1);
  },
);

test.concurrent.each([
  [{ email: "not-an-email", role: "admin" }],
  [{ email: "two@at@example.com", role: "admin" }],
  [{ email: "line\nbreak@example.com", role: "admin" }],
  [{ email: "", role: "admin" }],
  [{ role: "admin" }],
  [{ email: "someone@example.com", role: "member" }],
  [{ email: "someone@example.com" }],
])("inviting with %j is refused", async (input) => {
  const { owner, linkName } = await newWorkspace();
  await expect(invite(owner, linkName, input)).rejects.toMatchObject({
    reason: "invalid",
  });
  expect(await listInvitations(owner, linkName)).toEqual([]);
});

test.concurrent(
  "someone already invited or already a Member can't be invited again",
  async () => {
    const { owner, linkName, guest } = await invited();
    const again = { email: ` ${guest.email.toUpperCase()} `, role: "admin" };
    await expect(invite(owner, linkName, again)).rejects.toMatchObject({
      message: expect.stringContaining("already an Invitation"),
    });

    const member = await newMember(owner, linkName, "contributor");
    await expect(
      invite(owner, linkName, { email: member.email, role: "admin" }),
    ).rejects.toMatchObject({
      message: expect.stringContaining("already a Member"),
    });
    expect(await listInvitations(owner, linkName)).toHaveLength(1);
  },
);

test.concurrent(
  "resending makes an expired Invitation work again",
  async () => {
    const { owner, linkName, guest, id } = await invited();
    await expire(id);
    await expect(acceptInvitation(guest, id)).rejects.toMatchObject({
      message: expect.stringContaining("expired"),
    });

    await resendInvitation(owner, linkName, id);
    expect(emailsTo(guest.email)).toHaveLength(2);
    expect(invitationFor(guest.email)).toBe(id);
    await acceptInvitation(guest, id);
  },
);

test.concurrent(
  "expired, canceled, used and unknown Invitations each say why",
  async () => {
    const problem = async (caller: { id: string }, id: string) => {
      const opened = await openInvitation(caller, id).catch((error) => error);
      const accepted = await acceptInvitation(caller, id).catch(
        (error) => error,
      );
      expect(accepted.message).toBe(opened.message);
      return opened.message;
    };

    const expired = await invited();
    await expire(expired.id);
    expect(await problem(expired.guest, expired.id)).toContain("expired");

    const canceled = await invited();
    await cancelInvitation(canceled.owner, canceled.linkName, canceled.id);
    expect(await problem(canceled.guest, canceled.id)).toContain("canceled");
    expect(await listInvitations(canceled.owner, canceled.linkName)).toEqual(
      [],
    );
    await expect(
      resendInvitation(canceled.owner, canceled.linkName, canceled.id),
    ).rejects.toMatchObject({ reason: "not found" });

    const used = await invited();
    await getDatabase()
      .update(invitation)
      .set({ status: "accepted" })
      .where(eq(invitation.id, used.id));
    expect(await problem(used.guest, used.id)).toContain("already used");

    for (const id of [crypto.randomUUID(), "x", "null\0"]) {
      expect(await problem(used.guest, id)).toContain("doesn't exist");
    }
  },
);

test.concurrent(
  "only a User whose verified email matches can accept",
  async () => {
    const { owner, linkName, guest, id } = await invited();
    const stranger = await newUser();
    const refused = {
      reason: "not allowed",
      message: expect.stringContaining("different email"),
    };
    await expect(openInvitation(stranger, id)).rejects.toMatchObject(refused);
    await expect(acceptInvitation(stranger, id)).rejects.toMatchObject(refused);
    expect(await listOwnInvitations(stranger)).toEqual([]);

    const verify = (emailVerified: boolean) =>
      getDatabase()
        .update(user)
        .set({ emailVerified })
        .where(eq(user.id, guest.id));
    await verify(false);
    await expect(acceptInvitation(guest, id)).rejects.toMatchObject(refused);
    expect(await listOwnInvitations(guest)).toEqual([]);
    expect(await listMembers(owner, linkName)).toHaveLength(1);

    await verify(true);
    expect(await listOwnInvitations(guest)).toEqual([
      { id, workspaceName: "Acme Studio" },
    ]);
    await acceptInvitation(guest, id);
    expect(await listOwnInvitations(guest)).toEqual([]);
  },
);

test.concurrent(
  "accepting twice, even at the same moment, makes one Member",
  async () => {
    const { owner, linkName, guest, id } = await invited();
    const both = [acceptInvitation(guest, id), acceptInvitation(guest, id)];
    expect(await Promise.all(both)).toEqual([{ linkName }, { linkName }]);
    expect(await acceptInvitation(guest, id)).toEqual({ linkName });
    expect(await openInvitation(guest, id)).toMatchObject({ isMember: true });
    expect(await listMembers(owner, linkName)).toHaveLength(2);
  },
);

test.concurrent("accepting never changes the Role of a Member", async () => {
  const { owner, linkName, guest, id } = await invited("contributor");
  await acceptInvitation(guest, id);
  await changeRole(owner, linkName, guest.id, { role: "admin" });
  await acceptInvitation(guest, id);
  expect(await listMembers(owner, linkName)).toContainEqual(
    expect.objectContaining({ userId: guest.id, role: "admin" }),
  );
});

test.concurrent(
  "canceling and accepting at the same moment never does both",
  async () => {
    await severalTimes(async () => {
      const { owner, linkName, guest, id } = await invited();
      const [canceled, accepted] = await Promise.allSettled([
        cancelInvitation(owner, linkName, id),
        acceptInvitation(guest, id),
      ]);
      expect([canceled.status, accepted.status].sort()).toEqual([
        "fulfilled",
        "rejected",
      ]);
      expect(await listMembers(owner, linkName)).toHaveLength(
        accepted.status === "fulfilled" ? 2 : 1,
      );
    });
  },
);

test.concurrent(
  "if the email can't be sent, the Invitation stays and says so",
  async () => {
    const { owner, linkName } = await newWorkspace();
    const email = `broken-${crypto.randomUUID()}@example.com`;
    await expect(
      invite(owner, linkName, { email, role: "admin" }),
    ).rejects.toMatchObject({
      reason: "unavailable",
      message: expect.stringContaining("resend"),
    });
    expect(await listInvitations(owner, linkName)).toMatchObject([{ email }]);
  },
);

test.concurrent(
  "from another Workspace, every function acts as if this one doesn't exist",
  async () => {
    const { owner, linkName, id } = await invited();
    const { owner: sam, linkName: samsPlace } = await newWorkspace();
    const input = { email: "someone@example.com", role: "admin" };

    await expectNoAccess(linkName, [
      (workspace) => listInvitations(sam, workspace),
      (workspace) => invite(sam, workspace, input),
      (workspace) => invite(sam, workspace, {}),
      (workspace) => resendInvitation(sam, workspace, id),
      (workspace) => cancelInvitation(sam, workspace, id),
    ]);

    // Nor can it be reached through their own Workspace.
    for (const change of [resendInvitation, cancelInvitation]) {
      for (const other of [id, crypto.randomUUID(), "x"]) {
        await expect(change(sam, samsPlace, other)).rejects.toMatchObject({
          reason: "not found",
          message: "That Invitation is no longer pending.",
        });
      }
    }
    expect(await listInvitations(owner, linkName)).toHaveLength(1);
  },
);

/** Makes earlier emails of this User look as if they were sent a day ago. */
const dayPasses = (sender: { id: string }) =>
  getDatabase()
    .update(sentInvitation)
    .set({ sentAt: new Date(Date.now() - DAY - 1000) })
    .where(eq(sentInvitation.senderId, sender.id));

test.concurrent("nobody gets more than 3 emails a day", async () => {
  const { owner, linkName, guest, id } = await invited();
  await resendInvitation(owner, linkName, id);
  await cancelInvitation(owner, linkName, id);
  await invite(owner, linkName, { email: guest.email, role: "contributor" });
  const again = invitationFor(guest.email);

  // Neither again, nor by someone else here, nor from another Workspace.
  const tooMany = {
    reason: "not allowed",
    message: expect.stringContaining("already got 3 emails"),
  };
  await expect(resendInvitation(owner, linkName, again)).rejects.toMatchObject(
    tooMany,
  );
  const admin = await newMember(owner, linkName, "admin");
  await expect(resendInvitation(admin, linkName, again)).rejects.toMatchObject(
    tooMany,
  );
  const other = newLinkName();
  await createWorkspace(owner, { name: "Other", linkName: other });
  await expect(
    invite(owner, other, { email: guest.email, role: "admin" }),
  ).rejects.toMatchObject(tooMany);
  expect(await listInvitations(owner, other)).toEqual([]);
  // Deleting the Workspace doesn't help either.
  await deleteWorkspace(owner, linkName, { name: "Acme Studio" });
  const inviteAgain = () =>
    invite(owner, other, { email: guest.email, role: "contributor" });
  await expect(inviteAgain()).rejects.toMatchObject(tooMany);
  expect(emailsTo(guest.email)).toHaveLength(3);

  await dayPasses(owner);
  await inviteAgain();
  expect(emailsTo(guest.email)).toHaveLength(4);
});

test.concurrent(
  "a User or a Workspace sends at most 30 Invitations a day",
  async () => {
    const { owner, linkName } = await newWorkspace();
    const admin = await newMember(owner, linkName, "admin");
    const someone = () => ({
      email: `${crypto.randomUUID()}@example.com`,
      role: "contributor",
    });
    const tooMany = {
      reason: "not allowed",
      message:
        "Only 30 Invitations can be sent in 24 hours. Try again tomorrow.",
    };
    // Sending these for real would take a minute, and hold up the other tests.
    const { id: workspaceId } = await requireMember(owner, linkName);
    await getDatabase()
      .insert(sentInvitation)
      .values(
        Array.from({ length: 28 }, () => ({
          senderId: owner.id,
          workspaceId,
          recipient: crypto.randomUUID(),
        })),
      );
    // All at once, which mustn't let more through.
    const results = await Promise.allSettled(
      Array.from({ length: 4 }, () => invite(owner, linkName, someone())),
    );
    const refused = results.filter(({ status }) => status === "rejected");
    expect(refused).toMatchObject([{ reason: tooMany }, { reason: tooMany }]);

    // The Workspace is full, so someone else in it can't go on.
    await expect(invite(admin, linkName, someone())).rejects.toMatchObject(
      tooMany,
    );
    // And a new Workspace doesn't help, even without the old one.
    await deleteWorkspace(owner, linkName, { name: "Test" });
    const other = newLinkName();
    await createWorkspace(owner, { name: "Other", linkName: other });
    await expect(invite(owner, other, someone())).rejects.toMatchObject(
      tooMany,
    );
  },
);
