import { sql } from "drizzle-orm";
import { beforeAll, expect, inject, test, vi } from "vitest";

import { addComment } from "@/server/data/comments";
import { requireMember } from "@/server/data/membership";
import { createProject } from "@/server/data/projects";
import { search } from "@/server/data/search";
import { createTask, listTasks, moveTask } from "@/server/data/tasks";
import { getDatabase } from "@/server/db";

import {
  expectNoAccess,
  newMember,
  newProject,
  newWorkspace,
} from "../../../tests/workspaces";

beforeAll(() => {
  vi.stubEnv("DATABASE_URL", inject("databaseUrl"));
});

/** A Workspace with two Projects and some Tasks, and a short way to search. */
async function setup() {
  const { owner, linkName } = await newProject();
  await createProject(owner, linkName, {
    name: "Garden plan",
    prefix: "GARD",
    color: "green",
  });
  for (const [title, description] of [
    ["Fix the contact form", "It's broken on phones."],
    ["Write the plan", ""],
    ["Call the plumber", "About the **plan** at example.com/kitchen."],
    ["Order tiles", ""],
  ]) {
    await createTask(owner, linkName, "WEB", { title, description });
  }
  return {
    owner,
    linkName,
    /** What's found, as "WEB-1 title" or "Garden plan". */
    find: async (query: string) =>
      (await search(owner, linkName, query)).map((result) =>
        result.kind === "project"
          ? result.name
          : `${result.key} ${result.foundIn}`,
      ),
  };
}

test.concurrent("search finds titles, descriptions and Projects", async () => {
  const { owner, linkName, find } = await setup();
  // A match in a title comes before one in a description.
  expect(await find("plan")).toEqual([
    "Garden plan",
    "WEB-2 title",
    "WEB-3 description",
  ]);
  // In any order, any case, and with a word that isn't finished.
  expect(await find("FORM conta")).toEqual(["WEB-1 title"]);
  expect(await find("kitch")).toEqual(["WEB-3 description"]);
  // Every word must be there, and only the start of a word counts.
  expect(await find("contact tiles")).toEqual([]);
  expect(await find("ontact")).toEqual([]);
  for (const nothing of ["", " ", "?!", "'", ":*", "\\", "& | !"]) {
    expect(await find(nothing)).toEqual([]);
  }
  expect(await find("it's")).toEqual(["WEB-1 description"]);

  expect(await search(owner, linkName, "phones")).toEqual([
    {
      kind: "task",
      key: "WEB-1",
      title: "Fix the contact form",
      status: "Todo",
      category: "not started",
      project: {
        name: "Website",
        prefix: "WEB",
        color: "blue",
        isArchived: false,
      },
      foundIn: "description",
      excerpt: [
        { text: "It's broken on ", isMatch: false },
        { text: "phones", isMatch: true },
        { text: ".", isMatch: false },
      ],
      commentId: null,
    },
  ]);
});

test.concurrent("search finds Comments, and each Task once", async () => {
  const { owner, linkName, find } = await setup();
  const sam = await newMember(owner, linkName, "contributor", "Sam");
  const text = `@{${sam.id}}, the grout is grey`;
  await addComment(owner, linkName, "WEB-4", { text });
  await addComment(owner, linkName, "WEB-4", { text: "More grout" });
  await addComment(owner, linkName, "WEB-1", { text: "What form?" });
  expect(await find("grout")).toEqual(["WEB-4 comment"]);
  expect(await find("form")).toEqual(["WEB-1 title"]);

  const [found] = await search(owner, linkName, "grey");
  expect(found).toMatchObject({
    commentId: expect.any(String),
    excerpt: [{ text: "@Sam, the grout is " }, { text: "grey", isMatch: true }],
  });
});

test.concurrent("a whole Task Key comes first, also an old one", async () => {
  const { owner, linkName, find } = await setup();
  await createTask(owner, linkName, "WEB", { title: "Like WEB-1, but new" });
  expect(await find("web-1")).toEqual(["WEB-1 key", "WEB-5 title"]);
  await moveTask(owner, linkName, "WEB-1", { prefix: "GARD" });
  expect(await find(" WEB-1 ")).toEqual(["GARD-1 key", "WEB-5 title"]);
  expect(await find("GARD-1")).toEqual(["GARD-1 key"]);
  expect(await find("WEB-99")).toEqual([]);
});

test.concurrent("nothing from another Workspace is ever found", async () => {
  const { owner, linkName } = await setup();
  await addComment(owner, linkName, "WEB-1", { text: "Secret grout" });
  const { owner: eve, linkName: evesPlace } = await newWorkspace();
  for (const query of ["plan", "WEB-1", "grout", "website", "contact form"]) {
    expect(await search(owner, linkName, query)).not.toEqual([]);
    expect(await search(eve, evesPlace, query)).toEqual([]);
  }
  await expectNoAccess(linkName, [
    (workspace) => search(eve, workspace, "plan"),
    (workspace) => search(eve, workspace, ""),
  ]);
});

test("10,000 Tasks are searched in under half a second", async () => {
  const { owner, linkName } = await newProject();
  const workspace = await requireMember(owner, linkName);
  const { statuses } = await listTasks(owner, linkName, "WEB");
  // As many as one statement can add, with words that many of them share.
  await getDatabase().execute(sql`
    with created as (
      insert into task
        (workspace_id, project_id, status_id, title, description, board_order)
      select ${workspace.id}, project.id, ${statuses[0].id},
        'Task ' || n || ' about ' || (array['roof','door','wall'])[n % 3 + 1],
        repeat('Some words that are in every description. ', 10) || 'needle' || n,
        'a' || lpad(n::text, 6, '0')
      from generate_series(1, 10000) n, project
      where project.workspace_id = ${workspace.id}
      returning id, workspace_id
    )
    insert into task_key (workspace_id, prefix, number, task_id)
    select workspace_id, 'WEB', row_number() over (), id from created
  `);

  // The best of three, because the network is sometimes slow.
  const timeOf = async (run: () => Promise<unknown>) => {
    let fastest = Infinity;
    for (let i = 0; i < 3; i++) {
      const start = performance.now();
      await run();
      fastest = Math.min(fastest, performance.now() - start);
    }
    return fastest;
  };
  // GitHub's computers are on the other side of the world from the database,
  // while the app runs right next to it. So the way there doesn't count.
  // Searching goes twice: to check the membership, and to search.
  const trip = await timeOf(() => getDatabase().execute(sql`select 1`));

  for (const [query, count] of [
    ["needle77", 20],
    ["needle7777", 1],
    ["door", 20],
    ["some words", 20],
    ["WEB-5000", 1],
  ] as const) {
    const time = await timeOf(async () =>
      expect(await search(owner, linkName, query)).toHaveLength(count),
    );
    console.log(
      `Searching for "${query}": ${time.toFixed(0)} ms, of which ${(2 * trip).toFixed(0)} ms on the way`,
    );
    expect(time - 2 * trip).toBeLessThan(500);
  }
});
