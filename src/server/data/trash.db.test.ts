import { and, eq } from "drizzle-orm";
import { beforeAll, expect, inject, test, vi } from "vitest";

import { addComment } from "@/server/data/comments";
import { changeRole, listMembers, removeMember } from "@/server/data/members";
import { requireMember } from "@/server/data/membership";
import { countUnread, listNotifications } from "@/server/data/notifications";
import {
  createProject,
  editProject,
  listProjects,
} from "@/server/data/projects";
import { search } from "@/server/data/search";
import { addStatus, deleteStatus, editStatus } from "@/server/data/statuses";
import {
  createTask,
  editTask,
  getTask,
  listMyTasks,
  listTasks,
} from "@/server/data/tasks";
import {
  deleteOldTrash,
  emptyTrash,
  listTrash,
  restoreProject,
  restoreTask,
  trashProject,
  trashTask,
} from "@/server/data/trash";
import { getDatabase } from "@/server/db";
import { project, task } from "@/server/db/schema";

import {
  expectNoAccess,
  listActivity,
  newMember,
  newProject,
  newWorkspace,
} from "../../../tests/workspaces";

beforeAll(() => {
  vi.stubEnv("DATABASE_URL", inject("databaseUrl"));
});

/** Sam's Tasks WEB-1 to WEB-3, called One to Three. */
async function setup() {
  const { owner, linkName } = await newProject();
  const sam = await newMember(owner, linkName, "contributor", "Sam");
  for (const title of ["One", "Two", "Three"]) {
    const { key } = await createTask(owner, linkName, "WEB", { title });
    await editTask(owner, linkName, key, { assigneeId: sam.id });
  }
  const { statuses } = await listTasks(owner, linkName, "WEB");
  return {
    owner,
    sam,
    linkName,
    status: (name: string) => statuses.find((one) => one.name === name)!.id,
    keys: async () =>
      (await listTasks(owner, linkName, "WEB")).tasks.map(({ key }) => key),
    /** What's in the Trash, as "WEB-1" or "WEB". */
    trash: async () =>
      (await listTrash(sam, linkName)).map((item) =>
        item.kind === "project" ? item.project.prefix : item.key,
      ),
  };
}
const notFound = { reason: "not found" };
const notAllowed = { reason: "not allowed" };
const DAY = 24 * 60 * 60 * 1000;

test.concurrent(
  "a Task in the Trash is nowhere else, and comes back to its place",
  async () => {
    const { owner, sam, linkName, keys, trash } = await setup();
    await addComment(owner, linkName, "WEB-2", { text: "Needle" });
    await trashTask(sam, linkName, "WEB-2");

    expect(await keys()).toEqual(["WEB-1", "WEB-3"]);
    expect(await trash()).toEqual(["WEB-2"]);
    await expect(getTask(sam, linkName, "WEB-2")).rejects.toMatchObject(
      notFound,
    );
    await expect(
      editTask(sam, linkName, "WEB-2", { title: "New" }),
    ).rejects.toMatchObject(notFound);
    const { tasks } = await listMyTasks(sam, linkName);
    expect(tasks.map(({ key }) => key)).toEqual(["WEB-1", "WEB-3"]);
    for (const query of ["two", "needle", "WEB-2"]) {
      expect(await search(sam, linkName, query)).toEqual([]);
    }
    // Sam was assigned three Tasks, and WEB-2 got a Comment.
    expect(await countUnread(sam, linkName)).toBe(2);
    expect(await listNotifications(sam, linkName)).toHaveLength(2);
    expect((await listMembers(owner, linkName))[0].openTasks).toBe(2);

    const [item] = await listTrash(owner, linkName);
    expect(item).toMatchObject({
      title: "Two",
      by: { userId: sam.id, name: "Sam" },
      blockedBy: null,
    });
    expect(Date.parse(item.goneAt) - Date.parse(item.trashedAt)).toBe(30 * DAY);

    await restoreTask(owner, linkName, "WEB-2");
    expect(await keys()).toEqual(["WEB-1", "WEB-2", "WEB-3"]);
    expect(await trash()).toEqual([]);
    expect(await countUnread(sam, linkName)).toBe(4);
    await expect(restoreTask(owner, linkName, "WEB-2")).rejects.toMatchObject(
      notFound,
    );
  },
);

test.concurrent(
  "a Project takes its Tasks along, and brings back only those",
  async () => {
    const { owner, sam, linkName, keys, trash } = await setup();
    await trashTask(sam, linkName, "WEB-1");
    await trashProject(owner, linkName, "WEB");

    expect(await listProjects(owner, linkName)).toEqual([]);
    expect(await trash()).toEqual(["WEB", "WEB-1"]);
    expect(await listTrash(sam, linkName)).toMatchObject([
      { kind: "project", taskCount: 2 },
      { kind: "task", blockedBy: "trash" },
    ]);
    for (const call of [
      () => listTasks(sam, linkName, "WEB"),
      () => getTask(sam, linkName, "WEB-2"),
      () => createTask(sam, linkName, "WEB", { title: "New" }),
      () => editProject(owner, linkName, "WEB", { name: "New" }),
      () => trashProject(owner, linkName, "WEB"),
    ]) {
      await expect(call()).rejects.toMatchObject(notFound);
    }
    expect((await listMyTasks(sam, linkName)).tasks).toEqual([]);
    expect(await search(sam, linkName, "website")).toEqual([]);
    expect(await listNotifications(sam, linkName)).toEqual([]);

    await expect(restoreTask(sam, linkName, "WEB-1")).rejects.toMatchObject({
      reason: "not allowed",
      message: "Its Project is in the Trash too. Restore that first.",
    });
    await restoreProject(owner, linkName, "WEB");
    expect(await keys()).toEqual(["WEB-2", "WEB-3"]);
    await restoreTask(sam, linkName, "WEB-1");
    expect(await keys()).toEqual(["WEB-1", "WEB-2", "WEB-3"]);
  },
);

test.concurrent("a Task can't come back to an Archived Project", async () => {
  const { sam, linkName } = await setup();
  await trashTask(sam, linkName, "WEB-1");
  await editProject(sam, linkName, "WEB", { isArchived: true });
  await expect(trashTask(sam, linkName, "WEB-2")).rejects.toMatchObject(
    notAllowed,
  );
  await expect(restoreTask(sam, linkName, "WEB-1")).rejects.toMatchObject(
    notAllowed,
  );
  expect(await listTrash(sam, linkName)).toMatchObject([
    { blockedBy: "archive" },
  ]);
});

test.concurrent(
  "only Admins and Owners trash and restore Projects, and empty the Trash",
  async () => {
    const { owner, sam, linkName, trash } = await setup();
    const [{ trashedAt: upTo }] = await trashTask(sam, linkName, "WEB-1").then(
      () => listTrash(sam, linkName),
    );
    for (const call of [
      () => trashProject(sam, linkName, "WEB"),
      () => restoreProject(sam, linkName, "WEB"),
      () => emptyTrash(sam, linkName, { upTo }),
    ]) {
      await expect(call()).rejects.toMatchObject(notAllowed);
    }
    expect(await trash()).toEqual(["WEB-1"]);
    await changeRole(owner, linkName, sam.id, { role: "admin" });
    await trashProject(sam, linkName, "WEB");
    await restoreProject(sam, linkName, "WEB");
    await emptyTrash(sam, linkName, { upTo });
    expect(await trash()).toEqual([]);
  },
);

test.concurrent(
  "a restored Task whose Status is gone goes to the first of its category",
  async () => {
    const { owner, sam, linkName, status } = await setup();
    await editTask(sam, linkName, "WEB-1", { statusId: status("In Review") });
    await editTask(sam, linkName, "WEB-2", { statusId: status("In Review") });
    await trashTask(sam, linkName, "WEB-1");
    await deleteStatus(owner, linkName, "WEB", status("In Review"), {
      moveTo: status("Done"),
    });
    // The Status it waits in meanwhile changes its category, too.
    await addStatus(owner, linkName, "WEB", {
      name: "Doing",
      category: "active",
    });
    await editStatus(owner, linkName, "WEB", status("In Progress"), {
      category: "done",
    });

    await restoreTask(sam, linkName, "WEB-1");
    expect((await getTask(sam, linkName, "WEB-1")).status.name).toBe("Doing");
    expect((await getTask(sam, linkName, "WEB-2")).status.name).toBe("Done");
    // Its Timeline explains how it got there.
    const moves = (await listActivity(sam, linkName, "WEB-1"))
      .filter(({ field }) => field === "status")
      .map(({ oldValue, newValue }) => `${oldValue} to ${newValue}`);
    expect(moves).toEqual([
      "Todo to In Review",
      "In Review to In Progress",
      "In Progress to Doing",
    ]);
  },
);

test.concurrent(
  "a Task whose Status is deleted while in the Trash doesn't share a place",
  async () => {
    const { owner, sam, linkName, status, keys } = await setup();
    await editTask(sam, linkName, "WEB-1", { statusId: status("In Review") });
    await editTask(sam, linkName, "WEB-2", { statusId: status("In Progress") });
    await trashTask(sam, linkName, "WEB-1");
    await deleteStatus(owner, linkName, "WEB", status("In Review"), {});

    // Both were the first Task in their Status. Others still fit around WEB-2.
    const place = (above: string | null, below: string | null) =>
      editTask(sam, linkName, "WEB-3", {
        statusId: status("In Progress"),
        above,
        below,
      });
    await place("WEB-2", null);
    await place(null, "WEB-2");
    await restoreTask(sam, linkName, "WEB-1");
    expect(await keys()).toEqual(["WEB-3", "WEB-2", "WEB-1"]);
    await place("WEB-2", "WEB-1");
    expect(await keys()).toEqual(["WEB-2", "WEB-3", "WEB-1"]);
  },
);

test.concurrent(
  "a Former Member's Task that waited as finished comes back unassigned",
  async () => {
    const { owner, sam, linkName, status } = await setup();
    await editTask(sam, linkName, "WEB-1", { statusId: status("In Review") });
    await trashTask(sam, linkName, "WEB-1");
    await deleteStatus(owner, linkName, "WEB", status("In Review"), {});
    await addStatus(owner, linkName, "WEB", {
      name: "Doing",
      category: "active",
    });
    await editStatus(owner, linkName, "WEB", status("In Progress"), {
      category: "done",
    });
    await removeMember(owner, linkName, sam.id);

    await restoreTask(owner, linkName, "WEB-1");
    expect(await getTask(owner, linkName, "WEB-1")).toMatchObject({
      status: { name: "Doing" },
      assignee: null,
    });
  },
);

test.concurrent("a Former Member's Task comes back unassigned", async () => {
  const { owner, sam, linkName } = await setup();
  await trashTask(sam, linkName, "WEB-1");
  await removeMember(owner, linkName, sam.id);
  await restoreTask(owner, linkName, "WEB-1");
  expect((await getTask(owner, linkName, "WEB-1")).assignee).toBeNull();
});

test.concurrent(
  "emptying the Trash keeps what arrived meanwhile, and all keys used",
  async () => {
    const { owner, sam, linkName, trash } = await setup();
    await createProject(owner, linkName, {
      name: "Apps",
      prefix: "APP",
      color: "red",
    });
    await trashProject(owner, linkName, "APP");
    await trashTask(sam, linkName, "WEB-3");
    const [{ trashedAt: upTo }] = await listTrash(owner, linkName);
    await new Promise((resolve) => setTimeout(resolve, 5));
    await trashTask(sam, linkName, "WEB-1");

    await emptyTrash(owner, linkName, { upTo });
    expect(await trash()).toEqual(["WEB-1"]);
    await expect(
      emptyTrash(owner, linkName, { upTo: "soon" }),
    ).rejects.toMatchObject({ reason: "invalid" });

    expect(await createTask(owner, linkName, "WEB", { title: "New" })).toEqual({
      key: "WEB-4",
    });
    await expect(
      createProject(owner, linkName, {
        name: "Apps",
        prefix: "APP",
        color: "red",
      }),
    ).rejects.toMatchObject({ reason: "invalid" });
  },
);

test("the daily job deletes what's 30 days old, and can run twice", async () => {
  const { owner, sam, linkName, keys, trash } = await setup();
  await createProject(owner, linkName, {
    name: "Apps",
    prefix: "APP",
    color: "red",
  });
  await trashTask(sam, linkName, "WEB-1");
  await trashTask(sam, linkName, "WEB-2");
  await trashProject(owner, linkName, "APP");
  const db = getDatabase();
  // Other tests share this database, so only touch what's in this Workspace.
  const { id } = await requireMember(owner, linkName);
  const called = (title: string) =>
    and(eq(task.workspaceId, id), eq(task.title, title));
  const isApps = and(eq(project.workspaceId, id), eq(project.prefix, "APP"));
  const past = (days: number) => ({
    trashedAt: new Date(Date.now() - days * DAY),
  });
  await db.update(task).set(past(30.01)).where(called("One"));
  await db.update(task).set(past(29.99)).where(called("Two"));
  await db.update(project).set(past(31)).where(isApps);

  // It's already out of reach, even if the job doesn't run.
  expect(await trash()).toEqual(["WEB-2"]);
  await expect(restoreTask(sam, linkName, "WEB-1")).rejects.toMatchObject(
    notFound,
  );
  await expect(restoreProject(owner, linkName, "APP")).rejects.toMatchObject(
    notFound,
  );

  const left = async () => [
    await db.$count(task, called("One")),
    await db.$count(project, isApps),
  ];
  expect(await left()).toEqual([1, 1]);
  await Promise.all([deleteOldTrash(), deleteOldTrash()]);
  await deleteOldTrash();
  expect(await left()).toEqual([0, 0]);
  expect(await trash()).toEqual(["WEB-2"]);
  expect(await keys()).toEqual(["WEB-3"]);
});

test.concurrent(
  "from another Workspace, every function acts as if this one doesn't exist",
  async () => {
    const { owner, sam, linkName, trash } = await setup();
    await trashTask(sam, linkName, "WEB-1");
    const { owner: eve, linkName: evesPlace } = await newWorkspace();
    const [{ trashedAt: upTo }] = await listTrash(owner, linkName);
    await expectNoAccess(linkName, [
      (workspace) => listTrash(eve, workspace),
      (workspace) => trashTask(eve, workspace, "WEB-2"),
      (workspace) => trashProject(eve, workspace, "WEB"),
      (workspace) => restoreTask(eve, workspace, "WEB-1"),
      (workspace) => restoreProject(eve, workspace, "WEB"),
      (workspace) => emptyTrash(eve, workspace, { upTo }),
    ]);
    // Nor through their own.
    await expect(restoreTask(eve, evesPlace, "WEB-1")).rejects.toMatchObject(
      notFound,
    );
    await emptyTrash(eve, evesPlace, { upTo });
    expect(await trash()).toEqual(["WEB-1"]);
  },
);
