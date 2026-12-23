import { beforeAll, expect, inject, test, vi } from "vitest";

import { createProject } from "@/server/data/projects";
import {
  createTask,
  editTask,
  listMyTasks,
  listTasks,
} from "@/server/data/tasks";

import {
  expectNoAccess,
  newMember,
  newProject,
  newWorkspace,
} from "../../../tests/workspaces";

beforeAll(() => {
  vi.stubEnv("DATABASE_URL", inject("databaseUrl"));
});

test.concurrent(
  "My Tasks has everything assigned to the caller, across Projects",
  async () => {
    const { owner, linkName } = await newProject();
    const sam = await newMember(owner, linkName, "contributor", "Sam");
    for (const [name, prefix] of [
      ["Apps", "APP"],
      ["Zoo", "ZOO"],
    ]) {
      await createProject(owner, linkName, { name, prefix, color: "red" });
    }
    const add = async (prefix: string, title: string, assigneeId?: string) => {
      const { key } = await createTask(owner, linkName, prefix, { title });
      if (assigneeId) await editTask(owner, linkName, key, { assigneeId });
      return key;
    };
    await add("WEB", "Sam's", sam.id);
    const finished = await add("WEB", "Sam's, done", sam.id);
    await add("WEB", "Sam's, last", sam.id);
    await add("WEB", "Nobody's");
    await add("APP", "Owner's", owner.id);
    await add("APP", "Sam's app", sam.id);
    const { statuses } = await listTasks(owner, linkName, "WEB");
    const done = statuses.find(({ category }) => category === "done")!;
    await editTask(owner, linkName, finished, { statusId: done.id });

    const mine = await listMyTasks(sam, linkName);
    expect(mine.tasks).toMatchObject([
      { key: "APP-2", prefix: "APP", title: "Sam's app" },
      { key: "WEB-1", prefix: "WEB", assignee: { userId: sam.id } },
      { key: "WEB-3", dueDate: null, priority: "none" },
      { key: "WEB-2", statusId: done.id },
    ]);
    expect(mine.projects.map(({ prefix }) => prefix)).toEqual(["APP", "WEB"]);
    expect(mine.projects[1].statuses).toEqual(statuses);
    expect(mine.members.map(({ name }) => name)).toEqual(["Sam", "Test"]);
  },
);

test.concurrent("My Tasks stays within one Workspace", async () => {
  const { owner, linkName } = await newProject();
  await createTask(owner, linkName, "WEB", { title: "Dig" });
  await editTask(owner, linkName, "WEB-1", { assigneeId: owner.id });
  const { owner: eve, linkName: evesPlace } = await newWorkspace();
  await newMember(eve, evesPlace, "contributor");

  await expectNoAccess(linkName, [(workspace) => listMyTasks(eve, workspace)]);
  expect(await listMyTasks(eve, evesPlace)).toMatchObject({
    projects: [],
    tasks: [],
  });
});
