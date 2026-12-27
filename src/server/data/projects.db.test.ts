import { beforeAll, expect, inject, test, vi } from "vitest";

import { NO_TASKS } from "@/lib/project-rules";
import {
  createProject,
  editProject,
  listProjects,
} from "@/server/data/projects";
import { createTask, editTask, listTasks } from "@/server/data/tasks";
import { trashTask } from "@/server/data/trash";

import {
  expectNoAccess,
  newMember,
  newProject,
  newWorkspace,
} from "../../../tests/workspaces";

beforeAll(() => {
  vi.stubEnv("DATABASE_URL", inject("databaseUrl"));
});

/** A Project with its Statuses. */
async function getProject(
  caller: { id: string },
  linkName: string,
  prefix: string,
) {
  const [projects, { statuses }] = await Promise.all([
    listProjects(caller, linkName),
    listTasks(caller, linkName, prefix),
  ]);
  return {
    ...projects.find((project) => project.prefix === prefix),
    statuses,
  };
}

const website = {
  name: "Website",
  prefix: "WEB",
  description: "Our **public** site.",
  color: "blue",
};

test.concurrent(
  "a Contributor creates a Project, with the default Statuses",
  async () => {
    const { owner, linkName } = await newWorkspace();
    const sam = await newMember(owner, linkName, "contributor");
    expect(await listProjects(sam, linkName)).toEqual([]);

    await createProject(sam, linkName, { ...website, name: " Website " });

    expect(await getProject(owner, linkName, "WEB")).toMatchObject({
      ...website,
      statuses: [
        { name: "Todo", category: "not started" },
        { name: "In Progress", category: "active" },
        { name: "In Review", category: "active" },
        { name: "Done", category: "done" },
        { name: "Canceled", category: "canceled" },
      ],
    });
  },
);

test.concurrent("Projects are listed by name", async () => {
  const { owner, linkName } = await newWorkspace();
  await createProject(owner, linkName, { ...website, name: "zoo" });
  await createProject(owner, linkName, {
    name: "Apps",
    prefix: "APP",
    color: "red",
  });
  expect(await listProjects(owner, linkName)).toEqual([
    {
      name: "Apps",
      prefix: "APP",
      description: "",
      color: "red",
      isArchived: false,
      progress: null,
      taskCounts: NO_TASKS,
    },
    {
      name: "zoo",
      prefix: "WEB",
      description: website.description,
      color: "blue",
      isArchived: false,
      progress: null,
      taskCounts: NO_TASKS,
    },
  ]);
});

test.concurrent("each Project is listed with its own Progress", async () => {
  const { owner, linkName, prefix } = await newProject();
  await createProject(owner, linkName, {
    name: "Other",
    prefix: "OTHER",
    color: "red",
  });
  const { statuses } = await listTasks(owner, linkName, prefix);
  const add = async (name: string) => {
    const { key } = await createTask(owner, linkName, prefix, { title: name });
    const statusId = statuses.find((status) => status.name === name)!.id;
    await editTask(owner, linkName, key, { statusId });
  };
  await Promise.all(["Done", "Todo", "In Review", "Canceled"].map(add));
  await createTask(owner, linkName, "OTHER", { title: "Open" });

  const listed = await listProjects(owner, linkName);
  expect(listed.map(({ name, progress }) => [name, progress])).toEqual([
    ["Other", 0],
    ["Website", 33],
  ]);
});

test.concurrent(
  "each Project is listed with how many Tasks each Status Category has",
  async () => {
    const { owner, linkName, prefix } = await newProject();
    const elsewhere = await newProject();
    await createProject(owner, linkName, {
      name: "Attic",
      prefix: "ATTIC",
      color: "red",
    });
    const { statuses } = await listTasks(owner, linkName, prefix);
    const add = async (name: string) => {
      const { key } = await createTask(owner, linkName, prefix, {
        title: name,
      });
      const statusId = statuses.find((status) => status.name === name)!.id;
      await editTask(owner, linkName, key, { statusId });
      return key;
    };
    // Two Statuses are Active.
    await add("In Progress");
    await add("In Review");
    await add("Done");
    await trashTask(owner, linkName, await add("Done"));
    await trashTask(owner, linkName, await add("Canceled"));
    await createTask(owner, linkName, "ATTIC", { title: "Sort" });
    await editProject(owner, linkName, "ATTIC", { isArchived: true });
    // Another Workspace has a Project with the same prefix.
    await createTask(elsewhere.owner, elsewhere.linkName, prefix, {
      title: "Not here",
    });

    expect(await listProjects(owner, linkName)).toMatchObject([
      {
        name: "Attic",
        isArchived: true,
        taskCounts: { ...NO_TASKS, "not started": 1 },
      },
      { name: "Website", taskCounts: { ...NO_TASKS, active: 2, done: 1 } },
    ]);
    expect(
      await listProjects(elsewhere.owner, elsewhere.linkName),
    ).toMatchObject([
      { name: "Website", taskCounts: { ...NO_TASKS, "not started": 1 } },
    ]);
  },
);

test.concurrent.each([
  { name: " " },
  { name: "a".repeat(81) },
  { name: "null\0byte" },
  { name: undefined },
  { prefix: "W" },
  { prefix: "WEBSIT" },
  { prefix: "web" },
  { prefix: "W3B" },
  { prefix: "ÉTÉ" },
  { prefix: undefined },
  { color: "mauve" },
  { color: undefined },
  { description: "a".repeat(2001) },
  { description: "null\0byte" },
])("a Project with %j is refused", async (wrong) => {
  const { owner, linkName } = await newWorkspace();
  await expect(
    createProject(owner, linkName, { ...website, ...wrong }),
  ).rejects.toMatchObject({ reason: "invalid" });
  expect(await listProjects(owner, linkName)).toEqual([]);
});

test.concurrent(
  "a prefix is used once per Workspace, even by two requests at once",
  async () => {
    const [here, there] = [await newWorkspace(), await newWorkspace()];
    const results = await Promise.allSettled([
      createProject(here.owner, here.linkName, website),
      createProject(here.owner, here.linkName, website),
    ]);
    const refused = results.filter((result) => result.status === "rejected");
    expect(refused).toHaveLength(1);
    expect(refused[0].reason).toMatchObject({
      reason: "invalid",
      message: expect.stringContaining("already used"),
    });
    expect(await listProjects(here.owner, here.linkName)).toHaveLength(1);

    await createProject(there.owner, there.linkName, website);
  },
);

test.concurrent("only the fields sent are changed", async () => {
  const { owner, linkName } = await newWorkspace();
  const sam = await newMember(owner, linkName, "contributor");
  await createProject(owner, linkName, website);

  await Promise.all([
    editProject(sam, linkName, "WEB", { name: "Site" }),
    editProject(owner, linkName, "WEB", { color: "pink" }),
  ]);
  await editProject(owner, linkName, "WEB", { description: "" });
  await editProject(owner, linkName, "WEB", {});
  expect(await getProject(owner, linkName, "WEB")).toMatchObject({
    name: "Site",
    color: "pink",
    description: "",
    prefix: "WEB",
  });
});

test.concurrent("a prefix can't be changed, nor a field emptied", async () => {
  const { owner, linkName } = await newWorkspace();
  await createProject(owner, linkName, website);
  for (const wrong of [
    { prefix: "NEW" },
    { name: "" },
    { color: null },
    { description: 5 },
  ]) {
    await expect(
      editProject(owner, linkName, "WEB", wrong),
    ).rejects.toMatchObject({ reason: "invalid" });
  }
  expect(await getProject(owner, linkName, "WEB")).toMatchObject(website);
});

test.concurrent(
  "from another Workspace, every function acts as if this one doesn't exist",
  async () => {
    const { owner, linkName } = await newWorkspace();
    await createProject(owner, linkName, website);
    const { owner: sam, linkName: samsPlace } = await newWorkspace();

    await expectNoAccess(linkName, [
      (workspace) => listProjects(sam, workspace),
      (workspace) => listTasks(sam, workspace, "WEB"),
      (workspace) => createProject(sam, workspace, website),
      (workspace) => createProject(sam, workspace, {}),
      (workspace) => editProject(sam, workspace, "WEB", { name: "Mine" }),
    ]);
    // Nor through their own.
    for (const prefix of ["WEB", "NONE", "null\0"]) {
      const missing = { reason: "not found", message: "Project not found." };
      await expect(listTasks(sam, samsPlace, prefix)).rejects.toMatchObject(
        missing,
      );
      await expect(
        editProject(sam, samsPlace, prefix, { name: "Mine" }),
      ).rejects.toMatchObject(missing);
    }
    expect(await getProject(owner, linkName, "WEB")).toMatchObject(website);
  },
);
