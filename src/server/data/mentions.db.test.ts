import { eq } from "drizzle-orm";
import { beforeAll, expect, inject, test, vi } from "vitest";

import { addComment, editComment } from "@/server/data/comments";
import { removeMember } from "@/server/data/members";
import { listNotifications } from "@/server/data/notifications";
import { createTask, editTask, getTask } from "@/server/data/tasks";
import { type Comment, listTimeline } from "@/server/data/timeline";
import { getDatabase } from "@/server/db";
import { user } from "@/server/db/auth-schema";

import {
  newMember,
  newProject,
  newUser,
  severalTimes,
} from "../../../tests/workspaces";

beforeAll(() => {
  vi.stubEnv("DATABASE_URL", inject("databaseUrl"));
});

/** An Owner, Sam and Alex in a Workspace with the Task WEB-1. */
async function setup() {
  const { owner, linkName } = await newProject();
  const sam = await newMember(owner, linkName, "contributor", "Sam");
  const alex = await newMember(owner, linkName, "contributor", "Alex");
  await createTask(owner, linkName, "WEB", { title: "Dig" });
  return {
    owner,
    sam,
    alex,
    linkName,
    /** Why someone was notified, oldest first. */
    told: async (who: { id: string }) =>
      (await listNotifications(who, linkName))
        .map(({ reason, task }) => `${reason} ${task.key}`)
        .reverse(),
    comments: async () =>
      (await listTimeline(owner, linkName, "WEB-1")).filter(
        (item): item is Comment => item.kind === "comment",
      ),
  };
}
const at = ({ id }: { id: string }) => `@{${id}}`;

test.concurrent(
  "a mentioned Member is notified once per text, and not by themselves",
  async () => {
    const { owner, sam, alex, linkName, told, comments } = await setup();
    await addComment(owner, linkName, "WEB-1", {
      text: `${at(sam)} ${at(sam)} ${at(owner)}`,
    });
    expect(await told(sam)).toEqual(["mentioned WEB-1"]);
    expect(await told(owner)).toEqual([]);

    // Editing only tells those who are new in it.
    const [{ id }] = await comments();
    const text = `${at(sam)} and ${at(alex)}`;
    await editComment(owner, linkName, "WEB-1", id, { text });
    expect(await told(sam)).toEqual(["mentioned WEB-1"]);
    expect(await told(alex)).toEqual(["mentioned WEB-1"]);
    expect(await listNotifications(alex, linkName)).toMatchObject([
      { commentId: id },
    ]);
  },
);

test.concurrent("Mentions work in descriptions", async () => {
  const { owner, sam, alex, linkName, told } = await setup();
  await createTask(owner, linkName, "WEB", {
    title: "Water",
    description: `Ask ${at(sam)}`,
  });
  await editTask(owner, linkName, "WEB-2", {
    description: `Ask ${at(sam)} or ${at(alex)}`,
    assigneeId: alex.id,
  });
  expect(await told(sam)).toEqual(["mentioned WEB-2"]);
  // Assigned and mentioned in one go is still one Notification.
  expect(await told(alex)).toEqual(["assigned WEB-2"]);
  expect((await getTask(sam, linkName, "WEB-2")).mentions).toEqual([
    { userId: sam.id, name: "Sam" },
    { userId: alex.id, name: "Alex" },
  ]);
});

test.concurrent(
  "someone both mentioned and assigned gets one Notification for a Comment",
  async () => {
    const { owner, sam, linkName, told } = await setup();
    await editTask(owner, linkName, "WEB-1", { assigneeId: sam.id });
    await addComment(owner, linkName, "WEB-1", { text: at(sam) });
    expect(await told(sam)).toEqual(["assigned WEB-1", "mentioned WEB-1"]);
  },
);

test.concurrent("only current Members can be newly mentioned", async () => {
  const { owner, sam, linkName, comments } = await setup();
  await addComment(owner, linkName, "WEB-1", { text: `Bye ${at(sam)}` });
  await removeMember(owner, linkName, sam.id);

  const outsider = await newUser("Outsider");
  for (const someone of [sam, outsider]) {
    await expect(
      addComment(owner, linkName, "WEB-1", { text: at(someone) }),
    ).rejects.toMatchObject({ reason: "invalid" });
    await expect(
      createTask(owner, linkName, "WEB", {
        title: "No",
        description: at(someone),
      }),
    ).rejects.toMatchObject({ reason: "invalid" });
  }

  // The old Mention stays, with their name.
  const [{ id }] = await comments();
  const text = `Goodbye ${at(sam)}`;
  await editComment(owner, linkName, "WEB-1", id, { text });
  expect(await comments()).toMatchObject([
    { text, mentions: [{ name: "Sam" }] },
  ]);
});

test.concurrent("Mentions show a new name, and none once deleted", async () => {
  const { owner, sam, linkName, comments } = await setup();
  await addComment(owner, linkName, "WEB-1", { text: at(sam) });
  const db = getDatabase();
  await db.update(user).set({ name: "Samuel" }).where(eq(user.id, sam.id));
  expect(await comments()).toMatchObject([{ mentions: [{ name: "Samuel" }] }]);
  await db.delete(user).where(eq(user.id, sam.id));
  expect(await comments()).toMatchObject([{ text: at(sam), mentions: [] }]);
});

test.concurrent("mentioning a Task's Assignee while they're removed", () =>
  severalTimes(async () => {
    const { owner, sam, linkName } = await setup();
    await editTask(owner, linkName, "WEB-1", { assigneeId: sam.id });
    const [edited, removed] = await Promise.allSettled([
      editTask(owner, linkName, "WEB-1", { description: at(sam) }),
      removeMember(owner, linkName, sam.id),
    ]);
    // One waits for the other, so neither fails for a reason nobody can see.
    expect(removed.status).toBe("fulfilled");
    if (edited.status === "rejected") {
      expect(edited.reason).toMatchObject({ reason: "invalid" });
    }
    expect((await getTask(owner, linkName, "WEB-1")).assignee).toBeNull();
  }),
);
