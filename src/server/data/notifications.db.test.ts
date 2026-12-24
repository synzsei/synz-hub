import { eq } from "drizzle-orm";
import { beforeAll, expect, inject, test, vi } from "vitest";

import { addComment, deleteComment } from "@/server/data/comments";
import { removeMember } from "@/server/data/members";
import { requireMember } from "@/server/data/membership";
import {
  countUnread,
  listNotifications,
  markAllRead,
  markRead,
} from "@/server/data/notifications";
import { createTask, editTask, getTask, moveTask } from "@/server/data/tasks";
import { createProject } from "@/server/data/projects";
import { getDatabase } from "@/server/db";
import { member, user } from "@/server/db/auth-schema";

import {
  expectNoAccess,
  newMember,
  newProject,
  newWorkspace,
} from "../../../tests/workspaces";

beforeAll(() => {
  vi.stubEnv("DATABASE_URL", inject("databaseUrl"));
});

/** An Owner called Test, and Sam, in a Workspace with the Task WEB-1. */
async function setup() {
  const { owner, linkName } = await newProject();
  const sam = await newMember(owner, linkName, "contributor", "Sam");
  await createTask(owner, linkName, "WEB", { title: "Dig" });
  return {
    owner,
    sam,
    linkName,
    assign: (caller: { id: string }, assigneeId: string | null) =>
      editTask(caller, linkName, "WEB-1", { assigneeId }),
    comment: (caller: { id: string }, text = "Hi") =>
      addComment(caller, linkName, "WEB-1", { text }),
  };
}

test.concurrent(
  "the Assignee is notified when they're assigned, and about Comments",
  async () => {
    const { owner, sam, linkName, assign, comment } = await setup();
    await comment(owner, "Before anyone is assigned");
    await assign(owner, sam.id);
    await comment(owner);
    // The same Assignee again is no news.
    await assign(owner, sam.id);
    await editTask(owner, linkName, "WEB-1", { title: "Dig deep" });

    const task = { key: "WEB-1", title: "Dig deep" };
    const by = { userId: owner.id, name: "Test" };
    expect(await listNotifications(sam, linkName)).toEqual([
      expect.objectContaining({
        reason: "commented",
        by,
        task,
        commentId: expect.any(String),
        isRead: false,
      }),
      expect.objectContaining({
        reason: "assigned",
        by,
        task,
        commentId: null,
      }),
    ]);
    expect(await countUnread(sam, linkName)).toBe(2);
    expect(await listNotifications(owner, linkName)).toEqual([]);
  },
);

test.concurrent("nobody is notified about their own actions", async () => {
  const { sam, linkName, assign, comment } = await setup();
  await assign(sam, sam.id);
  await comment(sam);
  expect(await listNotifications(sam, linkName)).toEqual([]);
});

test.concurrent("a Former Member isn't notified", async () => {
  const { owner, sam, linkName, assign, comment } = await setup();
  await assign(owner, sam.id);
  // A finished Task keeps its Assignee.
  const { statuses } = await getTask(owner, linkName, "WEB-1");
  const done = statuses.find(({ category }) => category === "done")!;
  await editTask(owner, linkName, "WEB-1", { statusId: done.id });
  await removeMember(owner, linkName, sam.id);
  await comment(owner);

  // Only the first one is there, also after coming back.
  await getDatabase()
    .insert(member)
    .values({
      organizationId: (await requireMember(owner, linkName)).id,
      userId: sam.id,
      role: "contributor",
    });
  expect(await listNotifications(sam, linkName)).toMatchObject([
    { reason: "assigned" },
  ]);
});

test.concurrent(
  "Notifications are marked read one at a time, or all that were seen",
  async () => {
    const { owner, sam, linkName, assign, comment } = await setup();
    await assign(owner, sam.id);
    await comment(owner, "One");
    await comment(owner, "Two");
    const [second, first] = await listNotifications(sam, linkName);
    const unread = async () =>
      (await listNotifications(sam, linkName))
        .filter(({ isRead }) => !isRead)
        .map(({ id }) => id);

    await markRead(sam, linkName, String(first.id));
    await markRead(sam, linkName, String(first.id));
    expect(await countUnread(sam, linkName)).toBe(2);

    await comment(owner, "While Sam looks at the Inbox");
    const [newest] = await listNotifications(sam, linkName);
    await markAllRead(sam, linkName, { upTo: second.id });
    expect(await unread()).toEqual([newest.id]);
    expect(await countUnread(sam, linkName)).toBe(1);
  },
);

test.concurrent(
  "a deleted Comment takes its Notification along, and a moved Task keeps it",
  async () => {
    const { owner, sam, linkName, assign, comment } = await setup();
    await assign(owner, sam.id);
    await comment(owner);
    const [{ commentId }] = await listNotifications(sam, linkName);
    await deleteComment(owner, linkName, "WEB-1", commentId!);
    await createProject(owner, linkName, {
      name: "Apps",
      prefix: "APP",
      color: "red",
    });
    await moveTask(owner, linkName, "WEB-1", { prefix: "APP" });
    expect(await listNotifications(sam, linkName)).toMatchObject([
      { reason: "assigned", task: { key: "APP-1" } },
    ]);

    await getDatabase().delete(user).where(eq(user.id, owner.id));
    expect(await listNotifications(sam, linkName)).toMatchObject([
      { by: null },
    ]);
  },
);

test.concurrent("an Inbox is only its Member's, in one Workspace", async () => {
  const { owner, sam, linkName, assign } = await setup();
  await assign(owner, sam.id);
  const [{ id }] = await listNotifications(sam, linkName);

  // Not another Member's.
  await expect(markRead(owner, linkName, String(id))).rejects.toMatchObject({
    reason: "not found",
  });
  await markAllRead(owner, linkName, { upTo: id });
  // Nor through another Workspace of the same User.
  const { owner: eve, linkName: evesPlace } = await newWorkspace();
  expect(await listNotifications(eve, evesPlace)).toEqual([]);
  for (const wrong of [String(id), "0", "x", "1.5", "99999999999999999999"]) {
    await expect(markRead(eve, evesPlace, wrong)).rejects.toMatchObject({
      reason: "not found",
    });
  }
  await expectNoAccess(linkName, [
    (workspace) => listNotifications(eve, workspace),
    (workspace) => countUnread(eve, workspace),
    (workspace) => markRead(eve, workspace, String(id)),
    (workspace) => markAllRead(eve, workspace, { upTo: id }),
  ]);
  expect(await countUnread(sam, linkName)).toBe(1);
});
