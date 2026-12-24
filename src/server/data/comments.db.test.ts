import { eq } from "drizzle-orm";
import { beforeAll, expect, inject, test, vi } from "vitest";

import { addComment, deleteComment, editComment } from "@/server/data/comments";
import { removeMember } from "@/server/data/members";
import { createTask, editTask } from "@/server/data/tasks";
import { type Comment, listTimeline } from "@/server/data/timeline";
import { getDatabase } from "@/server/db";
import { user } from "@/server/db/auth-schema";

import {
  expectNoAccess,
  newMember,
  newProject,
} from "../../../tests/workspaces";

beforeAll(() => {
  vi.stubEnv("DATABASE_URL", inject("databaseUrl"));
});

/** A Workspace with an Owner, a Contributor called Sam, and the Task WEB-1. */
async function setup() {
  const { owner, linkName } = await newProject();
  const sam = await newMember(owner, linkName, "contributor", "Sam");
  await createTask(owner, linkName, "WEB", { title: "Dig" });
  const comments = async () =>
    (await listTimeline(owner, linkName, "WEB-1")).filter(
      (item): item is Comment => item.kind === "comment",
    );
  return { owner, sam, linkName, comments };
}

test.concurrent(
  "the Timeline shows Comments and Activity Entries, oldest first",
  async () => {
    const { owner, sam, linkName } = await setup();
    await addComment(sam, linkName, "WEB-1", { text: "**Ready?**" });
    await editTask(owner, linkName, "WEB-1", { title: "Dig deep" });
    await addComment(owner, linkName, "web-1", { text: "Yes" });

    expect(await listTimeline(sam, linkName, "WEB-1")).toMatchObject([
      { kind: "activity", field: "created", by: { name: "Test" } },
      {
        kind: "comment",
        text: "**Ready?**",
        by: { userId: sam.id, name: "Sam" },
        isEdited: false,
      },
      { kind: "activity", field: "title", newValue: "Dig deep" },
      { kind: "comment", text: "Yes" },
    ]);
  },
);

test.concurrent("only the author edits a Comment", async () => {
  const { owner, sam, linkName, comments } = await setup();
  await addComment(sam, linkName, "WEB-1", { text: "Redy" });
  const [{ id, at }] = await comments();

  await expect(
    editComment(owner, linkName, "WEB-1", id, { text: "Not Sam's words" }),
  ).rejects.toMatchObject({ reason: "not allowed" });
  await editComment(sam, linkName, "WEB-1", id, { text: "Redy" });
  expect(await comments()).toMatchObject([{ isEdited: false }]);
  await editComment(sam, linkName, "WEB-1", id, { text: "Ready" });
  expect(await comments()).toMatchObject([
    { text: "Ready", isEdited: true, at },
  ]);
});

test.concurrent(
  "authors delete their own Comments, and Admins and Owners anyone's",
  async () => {
    const { owner, sam, linkName, comments } = await setup();
    const alex = await newMember(owner, linkName, "admin");
    await addComment(owner, linkName, "WEB-1", { text: "Owner's" });
    await addComment(sam, linkName, "WEB-1", { text: "Sam's first" });
    await addComment(sam, linkName, "WEB-1", { text: "Sam's second" });
    const [owners, first, second] = await comments();

    await expect(
      deleteComment(sam, linkName, "WEB-1", owners.id),
    ).rejects.toMatchObject({ reason: "not allowed" });
    await deleteComment(sam, linkName, "WEB-1", first.id);
    await deleteComment(alex, linkName, "WEB-1", second.id);
    expect(await comments()).toMatchObject([{ text: "Owner's" }]);
    await expect(
      deleteComment(sam, linkName, "WEB-1", first.id),
    ).rejects.toMatchObject({ reason: "not found" });
  },
);

test.concurrent("an empty or endless Comment is refused", async () => {
  const { sam, linkName, comments } = await setup();
  for (const text of [undefined, 5, "", " \n ", "a\0b", "a".repeat(10_001)]) {
    await expect(
      addComment(sam, linkName, "WEB-1", { text }),
    ).rejects.toMatchObject({ reason: "invalid" });
  }
  expect(await comments()).toEqual([]);
});

test.concurrent(
  "a Former Member keeps their name, until they delete their account",
  async () => {
    const { owner, sam, linkName, comments } = await setup();
    await addComment(sam, linkName, "WEB-1", { text: "Bye" });
    await removeMember(owner, linkName, sam.id);
    expect(await comments()).toMatchObject([{ by: { name: "Sam" } }]);

    await getDatabase().delete(user).where(eq(user.id, sam.id));
    expect(await comments()).toMatchObject([{ text: "Bye", by: null }]);
  },
);

test.concurrent(
  "from another Workspace, every function acts as if this one doesn't exist",
  async () => {
    const { sam, linkName, comments } = await setup();
    await addComment(sam, linkName, "WEB-1", { text: "Ours" });
    const [{ id }] = await comments();
    const { owner: eve, linkName: evesPlace } = await newProject();
    await createTask(eve, evesPlace, "WEB", { title: "Theirs" });

    const text = "Mine now";
    await expectNoAccess(linkName, [
      (workspace) => listTimeline(eve, workspace, "WEB-1"),
      (workspace) => addComment(eve, workspace, "WEB-1", { text }),
      (workspace) => editComment(eve, workspace, "WEB-1", id, { text }),
      (workspace) => deleteComment(eve, workspace, "WEB-1", id),
    ]);
    // Nor through their own Task with the same key.
    for (const call of [
      () => editComment(eve, evesPlace, "WEB-1", id, { text }),
      () => deleteComment(eve, evesPlace, "WEB-1", id),
      () => deleteComment(eve, evesPlace, "WEB-1", "null\0"),
    ]) {
      await expect(call()).rejects.toMatchObject({ reason: "not found" });
    }
    expect(await comments()).toMatchObject([{ text: "Ours" }]);
  },
);
