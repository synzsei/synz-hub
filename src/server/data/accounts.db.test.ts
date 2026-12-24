import { createHash } from "node:crypto";

import { eq, getTableName, is, sql, Table } from "drizzle-orm";
import { beforeAll, expect, inject, test, vi } from "vitest";

import { deleteAccount, getAccount } from "@/server/data/accounts";
import { addComment } from "@/server/data/comments";
import {
  acceptInvitation,
  invite,
  listOwnInvitations,
  openInvitation,
} from "@/server/data/invitations";
import { changeRole, listMembers } from "@/server/data/members";
import { createTask, editTask, getTask, listTasks } from "@/server/data/tasks";
import { listTimeline } from "@/server/data/timeline";
import { listWorkspaces } from "@/server/data/workspaces";
import { getDatabase } from "@/server/db";
import * as authTables from "@/server/db/auth-schema";
import * as tables from "@/server/db/schema";

import {
  newMember,
  newProject,
  newUser,
  newWorkspace,
  severalTimes,
} from "../../../tests/workspaces";

vi.mock("@/server/email", async (importActual) => ({
  ...(await importActual<typeof import("@/server/email")>()),
  sendEmail: async () => undefined,
}));

beforeAll(() => {
  vi.stubEnv("DATABASE_URL", inject("databaseUrl"));
  vi.stubEnv("BETTER_AUTH_URL", "https://hub.example");
});

/** The names of the tables that have these words, in whatever column. */
async function tablesWith(words: string): Promise<string[]> {
  const names = [...Object.values(tables), ...Object.values(authTables)]
    .filter((value) => is(value, Table))
    .map((table) => getTableName(table));
  const found = [];
  for (const name of new Set(names)) {
    const { rowCount } = await getDatabase().execute(
      sql`select from ${sql.identifier(name)} as kept where position(lower(${words}) in lower(kept::text)) > 0`,
    );
    if (rowCount) found.push(name);
  }
  return found.sort();
}

test.concurrent("no table keeps their name or email", async () => {
  const { owner, linkName } = await newProject();
  const name = `Zoe ${crypto.randomUUID()}`;
  const zoe = await newMember(owner, linkName, "admin", name);

  // Everything personal that Better Auth can hold about them.
  const db = getDatabase();
  const token = crypto.randomUUID();
  const later = new Date(Date.now() + 60_000);
  await db
    .update(authTables.user)
    .set({ image: `https://pictures.example/${token}` })
    .where(eq(authTables.user.id, zoe.id));
  await db.insert(authTables.session).values({
    userId: zoe.id,
    token,
    expiresAt: later,
    updatedAt: new Date(),
  });
  await db.insert(authTables.account).values({
    userId: zoe.id,
    accountId: token,
    providerId: "google",
    idToken: `${name} ${zoe.email}`,
    updatedAt: new Date(),
  });
  await db.insert(authTables.verification).values([
    { identifier: `reset-password:${token}`, value: zoe.id, expiresAt: later },
    {
      identifier: `change-${zoe.email}`,
      value: "other",
      expiresAt: later,
    },
  ]);

  // Everything they can leave behind in a Workspace.
  await createTask(zoe, linkName, "WEB", { title: "Dig" });
  await editTask(owner, linkName, "WEB-1", { assigneeId: zoe.id });
  await addComment(zoe, linkName, "WEB-1", { text: "Mine" });
  await addComment(owner, linkName, "WEB-1", { text: `Hi @{${zoe.id}}` });
  const other = await newWorkspace();
  await invite(other.owner, other.linkName, {
    email: zoe.email.toUpperCase(),
    role: "contributor",
  });
  await invite(zoe, linkName, {
    email: "kim@example.com",
    role: "contributor",
  });

  expect(await tablesWith(name)).toEqual(["account", "user"]);
  expect(await tablesWith(zoe.email)).toEqual([
    "account",
    "invitation",
    "user",
    "verification",
  ]);
  expect(await tablesWith(token)).toEqual([
    "account",
    "session",
    "user",
    "verification",
  ]);

  await deleteAccount(zoe);

  const hash = createHash("sha256").update(zoe.email).digest("hex");
  for (const words of [name, zoe.email, token, hash]) {
    expect(await tablesWith(words)).toEqual([]);
  }
});

test.concurrent("what they did stays, by a Deleted User", async () => {
  const { owner, linkName } = await newProject();
  const zoe = await newMember(owner, linkName, "contributor", "Zoe");
  await createTask(zoe, linkName, "WEB", { title: "Dig" });
  await createTask(zoe, linkName, "WEB", { title: "Plant" });
  await addComment(zoe, linkName, "WEB-1", { text: "Mine" });
  await addComment(owner, linkName, "WEB-1", { text: `Hi @{${zoe.id}}` });
  const { statuses } = await listTasks(owner, linkName, "WEB");
  const done = statuses.find(({ category }) => category === "done")!;
  await editTask(owner, linkName, "WEB-1", { assigneeId: zoe.id });
  await editTask(owner, linkName, "WEB-2", {
    assigneeId: zoe.id,
    statusId: done.id,
  });

  await deleteAccount(zoe);

  const members = await listMembers(owner, linkName);
  expect(members.map(({ userId }) => userId)).toEqual([owner.id]);
  for (const key of ["WEB-1", "WEB-2"]) {
    expect((await getTask(owner, linkName, key)).assignee).toBeNull();
  }
  const timeline = await listTimeline(owner, linkName, "WEB-1");
  expect(timeline).toMatchObject([
    { kind: "activity", field: "created", by: null },
    { kind: "comment", by: null, text: "Mine" },
    { kind: "comment", by: { userId: owner.id }, mentions: [] },
    { kind: "activity", field: "assignee", newValue: "Deleted User" },
  ]);
});

test.concurrent(
  "the only Owner of a Workspace can't, until someone else is an Owner",
  async () => {
    const zoe = await newUser("Zoe");
    expect(await getAccount(zoe)).toEqual({
      hasPassword: false,
      onlyOwnerOf: [],
    });

    const shared = await newWorkspace("Shared");
    const { id: sharedId } = (await listWorkspaces(shared.owner))[0];
    const [roses, beans] = [
      await newWorkspace("Roses"),
      await newWorkspace("Beans"),
    ];
    const db = getDatabase();
    await db
      .insert(authTables.member)
      .values({ organizationId: sharedId, userId: zoe.id, role: "owner" });
    for (const { owner, linkName } of [roses, beans]) {
      const [{ id }] = await listWorkspaces(owner);
      await db
        .insert(authTables.member)
        .values({ organizationId: id, userId: zoe.id, role: "owner" });
      await changeRole(zoe, linkName, owner.id, { role: "admin" });
    }

    // Shared has another Owner, so it doesn't matter.
    expect((await getAccount(zoe)).onlyOwnerOf).toEqual([
      { name: "Beans", linkName: beans.linkName },
      { name: "Roses", linkName: roses.linkName },
    ]);
    await expect(deleteAccount(zoe)).rejects.toMatchObject({
      reason: "not allowed",
      message:
        "You're the only Owner of Beans and Roses. Make someone else an Owner, or delete them first.",
    });
    expect(await listWorkspaces(zoe)).toHaveLength(3);

    for (const { owner, linkName } of [roses, beans]) {
      await changeRole(zoe, linkName, owner.id, { role: "owner" });
    }
    await deleteAccount(zoe);
    expect(await listMembers(roses.owner, roses.linkName)).toHaveLength(1);
  },
);

test.concurrent("two Owners leaving at once can't both go", () =>
  severalTimes(async () => {
    const { owner, linkName } = await newWorkspace();
    const zoe = await newMember(owner, linkName, "owner", "Zoe");
    const results = await Promise.allSettled([
      deleteAccount(owner),
      deleteAccount(zoe),
    ]);
    expect(results.map(({ status }) => status).sort()).toEqual([
      "fulfilled",
      "rejected",
    ]);
  }),
);

test.concurrent("a Task assigned at the same moment ends up unassigned", () =>
  severalTimes(async () => {
    const { owner, linkName } = await newProject();
    const zoe = await newMember(owner, linkName, "contributor", "Zoe");
    await createTask(owner, linkName, "WEB", { title: "Dig" });
    const [assigned, deleted] = await Promise.allSettled([
      editTask(owner, linkName, "WEB-1", { assigneeId: zoe.id }),
      deleteAccount(zoe),
    ]);
    expect(deleted.status).toBe("fulfilled");
    if (assigned.status === "rejected") {
      expect(assigned.reason).toMatchObject({ reason: "invalid" });
    }
    expect((await getTask(owner, linkName, "WEB-1")).assignee).toBeNull();
  }),
);

test.concurrent("someone new with the same email starts afresh", async () => {
  const { owner, linkName } = await newWorkspace();
  const zoe = await newMember(owner, linkName, "admin", "Zoe");
  const other = await newWorkspace();
  await invite(other.owner, other.linkName, {
    email: zoe.email,
    role: "contributor",
  });
  await deleteAccount(zoe);

  const [again] = await getDatabase()
    .insert(authTables.user)
    .values({ name: "Zoe", email: zoe.email, emailVerified: true })
    .returning();
  expect(again.id).not.toBe(zoe.id);
  expect(await listWorkspaces(again)).toEqual([]);
  expect(await listOwnInvitations(again)).toEqual([]);
});

test.concurrent("those they invited can still join", async () => {
  const { owner, linkName } = await newWorkspace();
  const zoe = await newMember(owner, linkName, "admin", "Zoe");
  const guest = await newUser("Guest");
  await invite(zoe, linkName, { email: guest.email, role: "contributor" });
  await deleteAccount(zoe);

  const [{ id }] = await listOwnInvitations(guest);
  expect(await openInvitation(guest, id)).toMatchObject({
    invitedBy: owner.name,
  });
  await acceptInvitation(guest, id);
  expect(await listMembers(owner, linkName)).toHaveLength(2);
});
