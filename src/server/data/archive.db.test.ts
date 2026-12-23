import { beforeAll, expect, inject, test, vi } from "vitest";

import { addComment, deleteComment, editComment } from "@/server/data/comments";
import { removeMember } from "@/server/data/members";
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
  moveTask,
} from "@/server/data/tasks";
import { listTimeline } from "@/server/data/timeline";

import {
  expectNoAccess,
  newMember,
  newProject,
  newWorkspace,
  severalTimes,
} from "../../../tests/workspaces";

beforeAll(() => {
  vi.stubEnv("DATABASE_URL", inject("databaseUrl"));
});

/** Sam's Task WEB-1, with a Comment, in a Project next to another one. */
async function setup() {
  const { owner, linkName } = await newProject();
  const sam = await newMember(owner, linkName, "contributor", "Sam");
  await createProject(owner, linkName, {
    name: "Apps",
    prefix: "APP",
    color: "red",
  });
  await createTask(owner, linkName, "WEB", { title: "Dig" });
  await createTask(owner, linkName, "APP", { title: "Code" });
  await editTask(owner, linkName, "WEB-1", { assigneeId: sam.id });
  await addComment(sam, linkName, "WEB-1", { text: "Soon" });
  return {
    owner,
    sam,
    linkName,
    archive: (isArchived = true) =>
      editProject(sam, linkName, "WEB", { isArchived }),
  };
}

test.concurrent(
  "nothing in an Archived Project can change until it's restored",
  async () => {
    const { owner, sam, linkName, archive } = await setup();
    const { statuses } = await listTasks(owner, linkName, "WEB");
    const timeline = await listTimeline(sam, linkName, "WEB-1");
    const comment = String(timeline.at(-1)!.id);
    const everything = async () => [
      await listProjects(owner, linkName),
      await listTasks(owner, linkName, "WEB"),
      await getTask(owner, linkName, "WEB-1"),
      await listTimeline(owner, linkName, "WEB-1"),
    ];
    await archive();
    const before = await everything();

    const refused = {
      reason: "not allowed",
      message:
        "Website is archived, so nothing in it can change. Restore it first.",
    };
    for (const change of [
      () => editProject(owner, linkName, "WEB", { name: "Site" }),
      () => createTask(owner, linkName, "WEB", { title: "New" }),
      () => editTask(owner, linkName, "WEB-1", { title: "Dig deep" }),
      () => editTask(owner, linkName, "WEB-1", { statusId: statuses[1].id }),
      () => moveTask(owner, linkName, "WEB-1", { prefix: "APP" }),
      () => moveTask(owner, linkName, "APP-1", { prefix: "WEB" }),
      () => addComment(sam, linkName, "WEB-1", { text: "Later" }),
      () => editComment(sam, linkName, "WEB-1", comment, { text: "Later" }),
      () => deleteComment(sam, linkName, "WEB-1", comment),
      () =>
        addStatus(owner, linkName, "WEB", { name: "New", category: "active" }),
      () => editStatus(owner, linkName, "WEB", statuses[0].id, { name: "New" }),
      () => deleteStatus(owner, linkName, "WEB", statuses[1].id, {}),
    ]) {
      await expect(change()).rejects.toMatchObject(refused);
    }
    expect(await everything()).toEqual(before);

    await archive(false);
    await editTask(owner, linkName, "WEB-1", { title: "Dig deep" });
    expect(await getTask(owner, linkName, "WEB-1")).toMatchObject({
      title: "Dig deep",
      project: { isArchived: false },
    });
  },
);

test.concurrent(
  "an Archived Project leaves My Tasks, but search still finds it",
  async () => {
    const { sam, linkName, archive } = await setup();
    await archive();
    expect(await listMyTasks(sam, linkName)).toMatchObject({
      projects: [],
      tasks: [],
    });
    expect(await search(sam, linkName, "dig")).toMatchObject([
      { key: "WEB-1", project: { isArchived: true } },
    ]);
    expect(await search(sam, linkName, "website")).toMatchObject([
      { kind: "project", isArchived: true },
    ]);
  },
);

test.concurrent("removing a Member unassigns them there too", async () => {
  const { owner, sam, linkName, archive } = await setup();
  await archive();
  await removeMember(owner, linkName, sam.id);
  expect((await getTask(owner, linkName, "WEB-1")).assignee).toBeNull();
});

test.concurrent(
  "a change can't slip in while it's being archived",
  async () => {
    await severalTimes(async () => {
      const { owner, linkName, archive } = await setup();
      const [, added] = await Promise.allSettled([
        archive(),
        createTask(owner, linkName, "WEB", { title: "Quick" }),
      ]);
      const { tasks } = await listTasks(owner, linkName, "WEB");
      // Either it was first, or it was refused.
      expect(tasks).toHaveLength(added.status === "fulfilled" ? 2 : 1);
      expect((await listProjects(owner, linkName))[1].isArchived).toBe(true);
    });
  },
);

test.concurrent("archiving stays within one Workspace", async () => {
  const { owner, linkName } = await setup();
  const { owner: eve } = await newWorkspace();
  await expectNoAccess(linkName, [
    (workspace) => editProject(eve, workspace, "WEB", { isArchived: true }),
  ]);
  await expect(
    editProject(owner, linkName, "WEB", { isArchived: "yes" }),
  ).rejects.toMatchObject({ reason: "invalid" });
  expect((await listProjects(owner, linkName))[1].isArchived).toBe(false);
});
