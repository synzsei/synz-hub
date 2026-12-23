import { beforeAll, expect, inject, test, vi } from "vitest";

import { removeMember } from "@/server/data/members";
import { addStatus, deleteStatus, editStatus } from "@/server/data/statuses";
import {
  createTask,
  editTask,
  getTask,
  listActivity,
  listTasks,
} from "@/server/data/tasks";

import {
  expectNoAccess,
  newMember,
  newProject,
  severalTimes,
} from "../../../tests/workspaces";

beforeAll(() => {
  vi.stubEnv("DATABASE_URL", inject("databaseUrl"));
});

/** A Project, with shortcuts that find its Statuses by name. */
async function newWorkflow() {
  const { owner, linkName, prefix } = await newProject();
  const read = () => listTasks(owner, linkName, prefix);
  const id = async (name: string) =>
    (await read()).statuses.find((status) => status.name === name)!.id;
  return {
    owner,
    linkName,
    prefix,
    id,
    names: async () => (await read()).statuses.map(({ name }) => name),
    /** The Task Keys under each Status that has any. */
    board: async () => {
      const { statuses, tasks } = await read();
      return Object.fromEntries(
        statuses.flatMap(({ id, name }) => {
          const keys = tasks.filter(({ statusId }) => statusId === id);
          return keys.length ? [[name, keys.map(({ key }) => key)]] : [];
        }),
      );
    },
    add: (input: Parameters<typeof addStatus>[3]) =>
      addStatus(owner, linkName, prefix, input),
    edit: async (name: string, input: Parameters<typeof editStatus>[4]) =>
      editStatus(owner, linkName, prefix, await id(name), input),
    remove: async (name: string, moveTo?: string) =>
      deleteStatus(owner, linkName, prefix, await id(name), {
        moveTo: moveTo && (await id(moveTo)),
      }),
  };
}

test.concurrent(
  "a Contributor adds, renames and reorders Statuses",
  async () => {
    const { owner, linkName, prefix, id, names } = await newWorkflow();
    const sam = await newMember(owner, linkName, "contributor");
    await addStatus(sam, linkName, prefix, {
      name: " Blocked ",
      category: "active",
    });
    // Next to the others in its category.
    expect(await names()).toEqual([
      "Todo",
      "In Progress",
      "In Review",
      "Blocked",
      "Done",
      "Canceled",
    ]);

    await editStatus(sam, linkName, prefix, await id("Blocked"), {
      name: "Waiting",
      before: await id("In Progress"),
    });
    await editStatus(sam, linkName, prefix, await id("Todo"), { before: null });
    expect(await names()).toEqual([
      "Waiting",
      "In Progress",
      "In Review",
      "Done",
      "Canceled",
      "Todo",
    ]);
  },
);

test.concurrent(
  "the last Status in a category can't be deleted or changed to another",
  async () => {
    const { names, edit, remove } = await newWorkflow();
    const refused = {
      reason: "invalid",
      message: expect.stringContaining("at least one"),
    };
    for (const name of ["Todo", "Done", "Canceled"]) {
      await expect(remove(name)).rejects.toMatchObject(refused);
      await expect(edit(name, { category: "active" })).rejects.toMatchObject(
        refused,
      );
    }
    await remove("In Review");
    await expect(remove("In Progress")).rejects.toMatchObject(refused);
    expect(await names()).toEqual(["Todo", "In Progress", "Done", "Canceled"]);
  },
);

test.concurrent(
  "two Statuses deleted at the same moment never leave a category empty",
  async () => {
    await severalTimes(async () => {
      const { remove, names } = await newWorkflow();
      await Promise.allSettled([remove("In Progress"), remove("In Review")]);
      expect(await names()).toHaveLength(4);
    });
  },
);

test.concurrent("wrong names, categories and places are refused", async () => {
  const [here, there] = [await newWorkflow(), await newWorkflow()];
  const before = await here.names();
  for (const input of [
    { name: "", category: "active" },
    { name: "a".repeat(41), category: "active" },
    { name: "todo", category: "active" },
    { name: "New", category: "waiting" },
    { name: "New" },
  ]) {
    await expect(here.add(input)).rejects.toMatchObject({ reason: "invalid" });
  }
  for (const input of [
    { name: " " },
    { name: "DONE" },
    { category: null },
    { before: "x" },
    { before: await there.id("Done") },
  ]) {
    await expect(here.edit("Todo", input)).rejects.toMatchObject({
      reason: "invalid",
    });
  }
  // Its own name in other letters isn't taken.
  await here.edit("Todo", { name: "TODO" });
  expect(await here.names()).toEqual(["TODO", ...before.slice(1)]);
});

test.concurrent(
  "deleting a Status moves its Tasks to the bottom of another, in order",
  async () => {
    const { owner, linkName, prefix, id, board, names, remove } =
      await newWorkflow();
    const review = { statusId: await id("In Review") };
    for (const title of ["One", "Two", "Three"]) {
      await createTask(owner, linkName, prefix, { title });
    }
    await editTask(owner, linkName, "WEB-3", review);
    await editTask(owner, linkName, "WEB-1", review);

    await expect(remove("In Review")).rejects.toMatchObject({
      reason: "invalid",
      message: expect.stringContaining("Choose where"),
    });
    await expect(remove("In Review", "In Review")).rejects.toMatchObject({
      reason: "invalid",
    });
    await remove("In Review", "Todo");

    expect(await names()).not.toContain("In Review");
    expect(await board()).toEqual({ Todo: ["WEB-2", "WEB-3", "WEB-1"] });
    expect((await listActivity(owner, linkName, "WEB-3")).at(-1)).toMatchObject(
      {
        field: "status",
        oldValue: "In Review",
        newValue: "Todo",
        by: { userId: owner.id },
      },
    );
    // The one that was already there didn't change.
    expect(await listActivity(owner, linkName, "WEB-2")).toHaveLength(1);
  },
);

test.concurrent(
  "a Task added to a Status while it's being deleted isn't lost",
  async () => {
    await severalTimes(async () => {
      const { owner, linkName, prefix, add, edit, id, board, remove } =
        await newWorkflow();
      // New Tasks go to the first Status, so that's the one to delete.
      await add({ name: "First", category: "not started" });
      await edit("First", { before: await id("Todo") });
      await Promise.all([
        remove("First", "Todo"),
        createTask(owner, linkName, prefix, { title: "One" }),
        createTask(owner, linkName, prefix, { title: "Two" }),
      ]);
      expect((await board()).Todo.toSorted()).toEqual(["WEB-1", "WEB-2"]);
    });
  },
);

test.concurrent(
  "finished Tasks that become open again don't keep a Former Member",
  async () => {
    const { owner, linkName, prefix, id, add, edit, remove } =
      await newWorkflow();
    const sam = await newMember(owner, linkName, "contributor", "Sam");
    await add({ name: "Shipped", category: "done" });
    await add({ name: "Archived", category: "done" });
    for (const [key, name] of [
      ["WEB-1", "Shipped"],
      ["WEB-2", "Archived"],
    ]) {
      await createTask(owner, linkName, prefix, { title: name });
      await editTask(owner, linkName, key, {
        assigneeId: sam.id,
        statusId: await id(name),
      });
    }
    await removeMember(owner, linkName, sam.id);
    const assignee = async (key: string) =>
      (await getTask(owner, linkName, key)).assignee?.name;
    expect(await assignee("WEB-1")).toBe("Sam");

    await edit("Shipped", { category: "active" });
    await remove("Archived", "Todo");
    expect(await assignee("WEB-1")).toBeUndefined();
    expect(await assignee("WEB-2")).toBeUndefined();
    expect(
      (await listActivity(owner, linkName, "WEB-2")).slice(-2),
    ).toMatchObject([
      { field: "status", oldValue: "Archived", newValue: "Todo" },
      { field: "assignee", oldValue: "Sam", newValue: null },
    ]);
  },
);

test.concurrent(
  "from another Workspace, every function acts as if this one doesn't exist",
  async () => {
    const here = await newWorkflow();
    const { owner: sam, linkName: samsPlace } = await newProject();
    const id = await here.id("Todo");
    const added = { name: "Mine", category: "active" };

    await expectNoAccess(here.linkName, [
      (workspace) => addStatus(sam, workspace, "WEB", added),
      (workspace) => addStatus(sam, workspace, "WEB", {}),
      (workspace) => editStatus(sam, workspace, "WEB", id, { name: "Mine" }),
      (workspace) => deleteStatus(sam, workspace, "WEB", id, {}),
    ]);
    // Nor through their own, which has a Project with the same prefix.
    for (const other of [id, crypto.randomUUID(), "x"]) {
      for (const call of [
        () => editStatus(sam, samsPlace, "WEB", other, { name: "Mine" }),
        () => deleteStatus(sam, samsPlace, "WEB", other, {}),
      ]) {
        await expect(call()).rejects.toMatchObject({
          reason: "not found",
          message: "Status not found.",
        });
      }
    }
    expect(await here.names()).toHaveLength(5);
  },
);
