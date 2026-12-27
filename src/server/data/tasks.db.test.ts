import { beforeAll, expect, inject, test, vi } from "vitest";

import { listMembers, removeMember } from "@/server/data/members";
import { createProject } from "@/server/data/projects";
import {
  createTask,
  editTask,
  getTask,
  listTasks,
  moveTask,
} from "@/server/data/tasks";
import { deleteWorkspace } from "@/server/data/workspaces";

import {
  expectNoAccess,
  listActivity,
  newMember,
  newProject,
  newWorkspace,
  severalTimes,
} from "../../../tests/workspaces";

beforeAll(() => {
  vi.stubEnv("DATABASE_URL", inject("databaseUrl"));
});

type Caller = { id: string };

/** The Task Keys under each Status, in Board Order. Empty ones are left out. */
async function board(caller: Caller, linkName: string, prefix: string) {
  const { statuses, tasks } = await listTasks(caller, linkName, prefix);
  return Object.fromEntries(
    statuses
      .map(({ id, name }) => [
        name,
        tasks.filter(({ statusId }) => statusId === id).map(({ key }) => key),
      ])
      .filter(([, keys]) => keys.length > 0),
  );
}

async function statusId(
  caller: Caller,
  linkName: string,
  prefix: string,
  name: string,
) {
  const { statuses } = await listTasks(caller, linkName, prefix);
  return statuses.find((status) => status.name === name)!.id;
}

test.concurrent(
  "a Contributor creates Tasks, which go to the bottom of the first Status",
  async () => {
    const { owner, linkName, prefix } = await newProject();
    const sam = await newMember(owner, linkName, "contributor");

    const first = await createTask(sam, linkName, prefix, { title: " One " });
    const second = await createTask(sam, linkName, prefix, {
      title: "Two",
      description: "Some *text*.\n",
    });
    expect([first, second]).toEqual([{ key: "WEB-1" }, { key: "WEB-2" }]);

    expect(await board(owner, linkName, prefix)).toEqual({
      Todo: ["WEB-1", "WEB-2"],
    });
    expect(await getTask(owner, linkName, "WEB-1")).toMatchObject({
      key: "WEB-1",
      title: "One",
      description: "",
      status: { name: "Todo" },
      project: { name: "Website", prefix: "WEB" },
    });
    const listed = (await listTasks(owner, linkName, prefix)).tasks[1];
    expect(await getTask(owner, linkName, "web-2")).toMatchObject({
      key: "WEB-2",
      description: "Some *text*.\n",
      updatedAt: listed.updatedAt,
    });
  },
);

test.concurrent(
  "people creating Tasks at once get different keys",
  async () => {
    const { owner, linkName, prefix } = await newProject();
    const created = await Promise.all(
      ["A", "B", "C", "D", "E", "F"].map((title) =>
        createTask(owner, linkName, prefix, { title }),
      ),
    );
    const keys = created.map(({ key }) => key);
    expect(keys.toSorted()).toEqual(
      [1, 2, 3, 4, 5, 6].map((number) => `WEB-${number}`),
    );
    // In the order they got their numbers, so none share a place.
    const { Todo } = await board(owner, linkName, prefix);
    expect(Todo).toEqual(keys.toSorted());
  },
);

test.concurrent.each([
  { title: " " },
  { title: "a".repeat(201) },
  { title: undefined },
  { title: "Fine", description: "a".repeat(20_001) },
  { title: "Fine", description: "null\0byte" },
  { title: "Fine", description: null },
])("a Task with %j is refused, and uses up no number", async (input) => {
  const { owner, linkName, prefix } = await newProject();
  await expect(
    createTask(owner, linkName, prefix, input),
  ).rejects.toMatchObject({ reason: "invalid" });
  expect(await createTask(owner, linkName, prefix, { title: "Next" })).toEqual({
    key: "WEB-1",
  });
});

test.concurrent(
  "edits to different fields at once both survive, each with an Activity Entry",
  async () => {
    const { owner, linkName, prefix } = await newProject();
    const sam = await newMember(owner, linkName, "contributor", "Sam");
    await createTask(owner, linkName, prefix, { title: "Before" });

    await Promise.all([
      editTask(sam, linkName, "WEB-1", { title: "After" }),
      editTask(owner, linkName, "WEB-1", { description: "New" }),
    ]);

    expect(await getTask(owner, linkName, "WEB-1")).toMatchObject({
      title: "After",
      description: "New",
    });
    const entries = await listActivity(owner, linkName, "WEB-1");
    expect(entries).toHaveLength(3);
    expect(entries[0]).toMatchObject({
      field: "created",
      by: { userId: owner.id, name: "Test" },
    });
    expect(entries).toContainEqual(
      expect.objectContaining({
        field: "title",
        oldValue: "Before",
        newValue: "After",
        by: { userId: sam.id, name: "Sam" },
      }),
    );
    expect(entries).toContainEqual(
      expect.objectContaining({
        field: "description",
        oldValue: null,
        newValue: null,
        by: { userId: owner.id, name: "Test" },
      }),
    );
  },
);

test.concurrent(
  "changing the Status moves a Task to the bottom of the new one",
  async () => {
    const { owner, linkName, prefix } = await newProject();
    for (const title of ["One", "Two", "Three"]) {
      await createTask(owner, linkName, prefix, { title });
    }
    const done = await statusId(owner, linkName, prefix, "Done");
    await editTask(owner, linkName, "WEB-2", { statusId: done });
    await editTask(owner, linkName, "WEB-1", { statusId: done });

    expect(await board(owner, linkName, prefix)).toEqual({
      Todo: ["WEB-3"],
      Done: ["WEB-2", "WEB-1"],
    });
    expect(await listActivity(owner, linkName, "WEB-1")).toMatchObject([
      { field: "created" },
      { field: "status", oldValue: "Todo", newValue: "Done" },
    ]);
  },
);

test.concurrent(
  "an edit that changes nothing or is refused leaves no trace",
  async () => {
    const [here, there] = [await newProject(), await newProject()];
    const { owner, linkName, prefix } = here;
    await createTask(owner, linkName, prefix, { title: "Same" });
    const todo = await statusId(owner, linkName, prefix, "Todo");
    await editTask(owner, linkName, "WEB-1", { title: "Same", statusId: todo });
    await editTask(owner, linkName, "WEB-1", {});

    const elsewhere = await statusId(
      there.owner,
      there.linkName,
      there.prefix,
      "Done",
    );
    for (const wrong of [
      { title: "" },
      { title: "Changed", description: 5 },
      { title: "Changed", statusId: "x" },
      { title: "Changed", statusId: crypto.randomUUID() },
      { title: "Changed", statusId: elsewhere },
    ]) {
      await expect(
        editTask(owner, linkName, "WEB-1", wrong),
      ).rejects.toMatchObject({ reason: "invalid" });
    }
    expect(await getTask(owner, linkName, "WEB-1")).toMatchObject({
      title: "Same",
      status: { name: "Todo" },
    });
    expect(await listActivity(owner, linkName, "WEB-1")).toHaveLength(1);
  },
);

test.concurrent("a Workspace with Tasks can be deleted", async () => {
  const { owner, linkName, prefix } = await newProject();
  await createTask(owner, linkName, prefix, { title: "One" });
  await deleteWorkspace(owner, linkName, { name: "Test" });
  await expect(getTask(owner, linkName, "WEB-1")).rejects.toMatchObject({
    reason: "not found",
  });
});

test.concurrent(
  "from another Workspace, every function acts as if this one doesn't exist",
  async () => {
    const { owner, linkName, prefix } = await newProject();
    await createTask(owner, linkName, prefix, { title: "Secret" });
    const { owner: sam, linkName: samsPlace } = await newWorkspace();

    await expectNoAccess(linkName, [
      (workspace) => listTasks(sam, workspace, prefix),
      (workspace) => createTask(sam, workspace, prefix, { title: "Mine" }),
      (workspace) => createTask(sam, workspace, prefix, {}),
      (workspace) => getTask(sam, workspace, "WEB-1"),
      (workspace) => listActivity(sam, workspace, "WEB-1"),
      (workspace) => editTask(sam, workspace, "WEB-1", { title: "Mine" }),
      (workspace) => editTask(sam, workspace, "WEB-1", { title: "" }),
      (workspace) => moveTask(sam, workspace, "WEB-1", { prefix: "WEB" }),
    ]);
    // Nor through their own.
    for (const key of ["WEB-1", "WEB-99", "x", "null\0"]) {
      for (const call of [
        () => getTask(sam, samsPlace, key),
        () => listActivity(sam, samsPlace, key),
        () => editTask(sam, samsPlace, key, { title: "Mine" }),
        () => moveTask(sam, samsPlace, key, { prefix: "WEB" }),
      ]) {
        await expect(call()).rejects.toMatchObject({
          reason: "not found",
          message: "Task not found.",
        });
      }
    }
    expect(await getTask(owner, linkName, "WEB-1")).toMatchObject({
      title: "Secret",
    });
  },
);

/** A Project with one Task, and a Contributor to assign it to. */
async function assignable() {
  const { owner, linkName, prefix } = await newProject();
  const sam = await newMember(owner, linkName, "contributor", "Sam");
  await createTask(owner, linkName, prefix, { title: "One" });
  const get = () => getTask(owner, linkName, "WEB-1");
  const statuses = (await get()).statuses;
  return {
    owner,
    sam,
    linkName,
    prefix,
    get,
    edit: (input: Parameters<typeof editTask>[3]) =>
      editTask(owner, linkName, "WEB-1", input),
    status: (name: string) => ({
      statusId: statuses.find((status) => status.name === name)!.id,
    }),
  };
}

test.concurrent(
  "a Task gets an Assignee, a Priority and a Due Date, and loses them",
  async () => {
    const { owner, sam, linkName, prefix, get, edit } = await assignable();
    expect(await get()).toMatchObject({
      assignee: null,
      priority: "none",
      dueDate: null,
      members: [
        { userId: sam.id, name: "Sam" },
        { userId: owner.id, name: "Test" },
      ],
    });

    const set = {
      assigneeId: sam.id,
      priority: "high",
      dueDate: "2027-01-05",
    };
    await edit(set);
    const assigned = {
      assignee: { userId: sam.id, name: "Sam" },
      priority: "high",
      dueDate: "2027-01-05",
    };
    expect(await get()).toMatchObject(assigned);
    expect((await listTasks(owner, linkName, prefix)).tasks).toMatchObject([
      assigned,
    ]);
    await edit(set);
    await edit({ assigneeId: null, priority: "none", dueDate: null });
    expect(await get()).toMatchObject({ assignee: null, dueDate: null });

    const entries = await listActivity(owner, linkName, "WEB-1");
    expect(
      entries.map(({ field, oldValue, newValue }) => [
        field,
        oldValue,
        newValue,
      ]),
    ).toEqual([
      ["created", null, null],
      ["assignee", null, "Sam"],
      ["priority", "none", "high"],
      ["due date", null, "2027-01-05"],
      ["assignee", "Sam", null],
      ["priority", "high", "none"],
      ["due date", "2027-01-05", null],
    ]);
  },
);

test.concurrent("only Members can be assigned", async () => {
  const { owner, sam, linkName, get, edit } = await assignable();
  const { owner: stranger } = await newWorkspace();
  await removeMember(owner, linkName, sam.id);
  for (const wrong of [
    { assigneeId: stranger.id },
    { assigneeId: sam.id },
    { assigneeId: "x" },
    { assigneeId: 5 },
    { priority: "High" },
    { priority: null },
    { dueDate: "2027-02-30" },
    { dueDate: "tomorrow" },
    { dueDate: "" },
  ]) {
    await expect(edit(wrong)).rejects.toMatchObject({ reason: "invalid" });
  }
  expect(await get()).toMatchObject({ assignee: null, priority: "none" });
});

test.concurrent(
  "removing a Member unassigns their open Tasks and says how many beforehand",
  async () => {
    const task = await assignable();
    const { owner, sam, linkName, prefix, status } = task;
    for (const title of ["Two", "Three", "Four"]) {
      await createTask(owner, linkName, prefix, { title });
    }
    const assignee = { assigneeId: sam.id };
    await Promise.all([
      editTask(owner, linkName, "WEB-1", assignee),
      editTask(owner, linkName, "WEB-2", {
        ...assignee,
        ...status("In Review"),
      }),
      editTask(owner, linkName, "WEB-3", { ...assignee, ...status("Done") }),
    ]);
    const members = await listMembers(owner, linkName);
    expect(members.map(({ name, openTasks }) => [name, openTasks])).toEqual([
      ["Sam", 2],
      ["Test", 0],
    ]);

    await removeMember(owner, linkName, sam.id);
    const { tasks } = await listTasks(owner, linkName, prefix);
    const names = tasks.map(({ key, assignee }) => [key, assignee?.name]);
    expect(Object.fromEntries(names)).toEqual({
      "WEB-1": undefined,
      "WEB-2": undefined,
      "WEB-3": "Sam",
      "WEB-4": undefined,
    });
    const entries = await listActivity(owner, linkName, "WEB-1");
    expect(entries.at(-1)).toMatchObject({
      field: "assignee",
      oldValue: "Sam",
      newValue: null,
      by: { userId: owner.id },
    });

    // Moving it between finished Statuses keeps the name. Reopening doesn't.
    await editTask(owner, linkName, "WEB-3", status("Canceled"));
    expect(await getTask(owner, linkName, "WEB-3")).toMatchObject({
      assignee: { name: "Sam" },
    });
    await editTask(owner, linkName, "WEB-3", status("Todo"));
    expect(await getTask(owner, linkName, "WEB-3")).toMatchObject({
      assignee: null,
    });
    const reopened = await listActivity(owner, linkName, "WEB-3");
    expect(reopened.slice(-2)).toMatchObject([
      { field: "status", oldValue: "Canceled", newValue: "Todo" },
      { field: "assignee", oldValue: "Sam", newValue: null },
    ]);
  },
);

test.concurrent.each(["assigning", "reopening"])(
  "%s a Task while its Member is being removed never leaves it with them",
  async (how) => {
    await severalTimes(async () => {
      const { owner, sam, linkName, get, edit, status } = await assignable();
      const isReopened = how === "reopening";
      if (isReopened) await edit({ assigneeId: sam.id, ...status("Done") });

      await Promise.allSettled([
        edit(isReopened ? status("Todo") : { assigneeId: sam.id }),
        removeMember(owner, linkName, sam.id),
      ]);
      expect(await get()).toMatchObject({
        status: { name: "Todo" },
        assignee: null,
      });
    });
  },
);

/** A Workspace with the Projects WEB and APP, and one Task in WEB. */
async function twoProjects() {
  const { owner, linkName } = await newProject();
  await createProject(owner, linkName, {
    name: "App",
    prefix: "APP",
    color: "red",
  });
  await createTask(owner, linkName, "WEB", { title: "One" });
  const move = (key: string, prefix: string) =>
    moveTask(owner, linkName, key, { prefix });
  return { owner, linkName, move };
}

test.concurrent(
  "a moved Task gets a new key each time, and every old one leads to it",
  async () => {
    const { owner, linkName, move } = await twoProjects();
    await createTask(owner, linkName, "APP", { title: "Already here" });

    expect(await move("WEB-1", "APP")).toEqual({ key: "APP-2" });
    expect(await move("WEB-1", "WEB")).toEqual({ key: "WEB-2" });
    expect(await move("WEB-2", "APP")).toEqual({ key: "APP-3" });

    for (const key of ["WEB-1", "APP-2", "WEB-2", "APP-3"]) {
      expect(await getTask(owner, linkName, key)).toMatchObject({
        key: "APP-3",
        title: "One",
        project: { prefix: "APP" },
      });
    }
    await editTask(owner, linkName, "WEB-1", { title: "Changed" });
    expect(await createTask(owner, linkName, "WEB", { title: "New" })).toEqual({
      key: "WEB-3",
    });
    expect(await board(owner, linkName, "APP")).toEqual({
      Todo: ["APP-1", "APP-3"],
    });
    expect(await board(owner, linkName, "WEB")).toEqual({ Todo: ["WEB-3"] });
  },
);

test.concurrent(
  "it lands in the first Status of the same category, with all it had",
  async () => {
    const { owner, linkName } = await twoProjects();
    const sam = await newMember(owner, linkName, "contributor", "Sam");
    const fields = {
      priority: "high",
      dueDate: "2027-01-05",
      description: "Text",
    };
    await editTask(owner, linkName, "WEB-1", {
      ...fields,
      assigneeId: sam.id,
      statusId: await statusId(owner, linkName, "WEB", "In Review"),
    });

    await moveTask(sam, linkName, "WEB-1", { prefix: "APP" });
    expect(await getTask(owner, linkName, "APP-1")).toMatchObject({
      ...fields,
      assignee: { name: "Sam" },
      status: { name: "In Progress" },
    });
    const entries = await listActivity(owner, linkName, "APP-1");
    // Created, the five fields above, and these two.
    expect(entries).toHaveLength(8);
    expect(entries.slice(-2)).toMatchObject([
      { field: "project", oldValue: "WEB-1", newValue: "APP-1" },
      { field: "status", oldValue: "In Review", newValue: "In Progress" },
    ]);
  },
);

test.concurrent(
  "a Task can't be moved to where it is, or to another Workspace",
  async () => {
    const { owner, linkName, move } = await twoProjects();
    const { linkName: elsewhere, owner: sam } = await newWorkspace();
    await createProject(sam, elsewhere, {
      name: "Far",
      prefix: "FAR",
      color: "red",
    });
    for (const prefix of ["WEB", "FAR", "NONE", "x", ""]) {
      await expect(move("WEB-1", prefix)).rejects.toMatchObject({
        reason: "invalid",
      });
    }
    await expect(
      moveTask(owner, linkName, "WEB-1", { prefix: null }),
    ).rejects.toMatchObject({ reason: "invalid" });
    await expect(move("WEB-9", "APP")).rejects.toMatchObject({
      reason: "not found",
    });
    expect(await getTask(owner, linkName, "WEB-1")).toMatchObject({
      key: "WEB-1",
    });
  },
);

test.concurrent(
  "moving a Task both ways while editing it loses nothing",
  async () => {
    await severalTimes(async () => {
      const { owner, linkName, move } = await twoProjects();
      await createTask(owner, linkName, "APP", { title: "Two" });
      await Promise.all([
        move("WEB-1", "APP"),
        move("APP-1", "WEB"),
        editTask(owner, linkName, "WEB-1", { title: "Edited" }),
        editTask(owner, linkName, "APP-1", { title: "Edited" }),
      ]);
      expect(await getTask(owner, linkName, "WEB-1")).toMatchObject({
        key: "APP-2",
        title: "Edited",
      });
      expect(await getTask(owner, linkName, "APP-1")).toMatchObject({
        key: "WEB-2",
        title: "Edited",
      });
    });
  },
);

/** A Project with Tasks 1 to 4 under Todo, and a function to place them. */
async function fourTasks() {
  const { owner, linkName, prefix } = await newProject();
  for (const title of ["One", "Two", "Three", "Four"]) {
    await createTask(owner, linkName, prefix, { title });
  }
  const { statuses } = await listTasks(owner, linkName, prefix);
  return {
    owner,
    linkName,
    board: () => board(owner, linkName, prefix),
    place: (key: string, status: string, above?: string, below?: string) =>
      editTask(owner, linkName, key, {
        statusId: statuses.find(({ name }) => name === status)!.id,
        above: above ?? null,
        below: below ?? null,
      }),
  };
}

test.concurrent("Tasks are placed between others", async () => {
  const { owner, linkName, board, place } = await fourTasks();
  await place("WEB-4", "Todo", "WEB-1", "WEB-2");
  await place("WEB-1", "Todo", "WEB-3");
  expect(await board()).toEqual({
    Todo: ["WEB-4", "WEB-2", "WEB-3", "WEB-1"],
  });

  await place("WEB-2", "Done");
  await place("WEB-3", "Done", undefined, "WEB-2");
  await place("WEB-1", "Done", "WEB-3", "WEB-2");
  expect(await board()).toEqual({
    Todo: ["WEB-4"],
    Done: ["WEB-3", "WEB-1", "WEB-2"],
  });

  // Only a new Status is an Activity Entry. Reordering isn't.
  expect(await listActivity(owner, linkName, "WEB-1")).toMatchObject([
    { field: "created" },
    { field: "status", newValue: "Done" },
  ]);
  expect(await listActivity(owner, linkName, "WEB-4")).toHaveLength(1);
});

test.concurrent(
  "a place next to a Task that moved away still works",
  async () => {
    const { board, place } = await fourTasks();
    await place("WEB-2", "Done");
    await place("WEB-1", "Todo", "WEB-2", "WEB-4");
    await place("WEB-4", "Todo", "WEB-2");
    expect(await board()).toEqual({
      Todo: ["WEB-3", "WEB-1", "WEB-4"],
      Done: ["WEB-2"],
    });
  },
);

test.concurrent(
  "people moving Tasks at once never lose, duplicate or tie one",
  async () => {
    await severalTimes(async () => {
      const { board, place } = await fourTasks();
      await Promise.all([
        place("WEB-1", "Todo", "WEB-2", "WEB-3"),
        place("WEB-4", "Todo", "WEB-2", "WEB-3"),
        place("WEB-2", "Done"),
        place("WEB-3", "Done"),
        place("WEB-1", "In Review"),
      ]);
      const placed = await board();
      expect(Object.values(placed).flat().toSorted()).toEqual([
        "WEB-1",
        "WEB-2",
        "WEB-3",
        "WEB-4",
      ]);
      // Tasks that share a place could swap whenever one of them changes.
      const again = await board();
      expect(again).toEqual(placed);
    });
  },
);
