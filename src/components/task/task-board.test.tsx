import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";

import { ProjectTasks } from "@/components/task/project-tasks";
import { apiPaths } from "@/lib/api-paths";
import type { TaskList } from "@/server/data/tasks";

// Next.js follows the address by itself. Here only the first one counts.
vi.mock("next/navigation", () => ({
  usePathname: () => window.location.pathname,
  useSearchParams: () => new URLSearchParams(window.location.search),
}));

afterEach(() => {
  vi.unstubAllGlobals();
  window.history.replaceState(null, "", "/");
});

const list: TaskList = {
  statuses: [
    { id: "s1", name: "Todo", category: "not started" },
    { id: "s2", name: "In Review", category: "active" },
    { id: "s3", name: "Done", category: "done" },
  ],
  members: [],
  tasks: (
    [
      ["WEB-1", "s1", "low"],
      ["WEB-2", "s1", "urgent"],
      ["WEB-3", "s3", "high"],
    ] as const
  ).map(([key, statusId, priority]) => ({
    key,
    statusId,
    title: `Task ${key}`,
    assignee: null,
    priority,
    dueDate: null,
    createdAt: "2027-01-05T10:00:00.000Z",
    updatedAt: "2027-01-05T10:00:00.000Z",
  })),
};

/** Shows the board. The server never answers, unless `refuse` is called. */
function setup(query = "", isArchived = false) {
  const project = { prefix: "WEB", isArchived };
  window.history.replaceState(null, "", `/${query}`);
  const sent: { path: string; fields: unknown }[] = [];
  let refuse = () => {};
  vi.stubGlobal("fetch", (path: string, init?: RequestInit) => {
    if (!init?.method) {
      return Promise.resolve(
        Response.json(path.endsWith("/projects") ? [project] : list),
      );
    }
    sent.push({ path, fields: JSON.parse(String(init.body)) });
    return new Promise((resolve) => {
      refuse = () =>
        resolve(Response.json({ message: "Not today." }, { status: 400 }));
    });
  });
  const client = new QueryClient();
  const path = [apiPaths.tasks("acme", "WEB")];
  client.setQueryData(path, list);
  client.setQueryData([apiPaths.projects("acme")], [project]);
  render(
    <QueryClientProvider client={client}>
      <ProjectTasks linkName="acme" prefix="WEB" initialView="board" />
    </QueryClientProvider>,
  );
  const refresh = (newer: TaskList) =>
    act(async () => {
      client.setQueryData(path, newer);
      // It tells the page a moment later.
      await new Promise((resolve) => setTimeout(resolve));
    });
  return { sent, refresh, refuse: () => act(async () => refuse()) };
}

/** The Task Keys in each column. */
const board = () =>
  Object.fromEntries(
    screen.getAllByRole("region").map((column) => [
      within(column).getByRole("heading").textContent!.replace(/ \d+$/, ""),
      within(column)
        .queryAllByRole("link")
        .map((link) => link.textContent!.replace("Task ", "")),
    ]),
  );
/** The button that opens a Task's menu. */
const moveTo = (key: string) =>
  screen.getByRole("button", { name: `Move ${key} to` });
const press = (key: string) =>
  fireEvent.keyDown(document.activeElement!, { key });
const focus = (name: string) => screen.getByRole("link", { name }).focus();
const said = () =>
  screen.getByRole("status", { name: "Moves on the board" }).textContent;

test("a Task is moved with the keyboard, and each step is announced", async () => {
  const { sent } = setup();
  focus("Task WEB-1");
  press(" ");
  expect(said()).toBe("Picked up WEB-1: Todo, 1 of 2.");
  press("ArrowDown");
  expect(said()).toBe("Moved WEB-1: Todo, 2 of 2.");
  press("ArrowRight");
  expect(said()).toBe("Moved WEB-1: In Review, 1 of 1.");
  press("ArrowRight");
  press("ArrowRight");
  expect(said()).toBe("Moved WEB-1: Done, 1 of 2.");
  press("ArrowDown");
  expect(said()).toBe("Moved WEB-1: Done, 2 of 2.");
  press("ArrowUp");
  expect(board()).toEqual({
    Todo: ["WEB-2"],
    "In Review": [],
    Done: ["WEB-1", "WEB-3"],
  });
  expect(document.activeElement).toHaveProperty("textContent", "Task WEB-1");
  expect(sent).toEqual([]);

  press(" ");
  expect(said()).toBe("Dropped WEB-1: Done, 1 of 2.");
  await waitFor(() =>
    expect(sent).toEqual([
      {
        path: "/api/workspaces/acme/tasks/WEB-1",
        fields: { statusId: "s3", above: null, below: "WEB-3" },
      },
    ]),
  );
  expect(board().Done).toEqual(["WEB-1", "WEB-3"]);
});

test("a new order within a column leaves the Status alone", async () => {
  const { sent } = setup();
  focus("Task WEB-1");
  for (const key of [" ", "ArrowDown", " "]) press(key);
  await waitFor(() =>
    expect(sent).toEqual([
      {
        path: "/api/workspaces/acme/tasks/WEB-1",
        fields: { above: "WEB-2", below: null },
      },
    ]),
  );
  expect(board().Todo).toEqual(["WEB-2", "WEB-1"]);
});

test("Escape puts a Task back, and nothing is sent", async () => {
  const { sent } = setup();
  focus("Task WEB-2");
  press(" ");
  press("ArrowRight");
  press("Escape");
  expect(said()).toBe("Put back WEB-2: Todo, 2 of 2.");
  expect(board().Todo).toEqual(["WEB-1", "WEB-2"]);
  expect(document.activeElement).toHaveProperty("textContent", "Task WEB-2");

  // Dropped where it was, there's nothing to save either.
  press(" ");
  press(" ");
  await act(async () => {});
  expect(sent).toEqual([]);
});

test("the menu moves a Task to the bottom, and a refusal brings it back", async () => {
  const { sent, refuse } = setup();
  fireEvent.click(moveTo("WEB-1"));
  fireEvent.click(await screen.findByRole("menuitemradio", { name: "Done" }));

  await waitFor(() => expect(board().Done).toEqual(["WEB-3", "WEB-1"]));
  await waitFor(() => expect(document.activeElement).toBe(moveTo("WEB-1")));
  await waitFor(() => expect(sent).toHaveLength(1));

  await refuse();
  expect((await screen.findByRole("alert")).textContent).toBe("Not today.");
  expect(board().Todo).toEqual(["WEB-1", "WEB-2"]);
});

test("others' changes wait while a Task is held, and show once it's dropped", async () => {
  const { sent, refresh } = setup();
  focus("Task WEB-1");
  press(" ");
  press("ArrowRight");

  // Someone else moved WEB-2 to where this one is going.
  const [first, second, third] = list.tasks;
  await refresh({
    ...list,
    tasks: [first, { ...second, statusId: "s2" }, third],
  });
  expect(board()).toEqual({
    Todo: ["WEB-2"],
    "In Review": ["WEB-1"],
    Done: ["WEB-3"],
  });
  press(" ");
  await waitFor(() =>
    expect(board()).toEqual({
      Todo: [],
      "In Review": ["WEB-2", "WEB-1"],
      Done: ["WEB-3"],
    }),
  );
  expect(sent).toMatchObject([
    { fields: { statusId: "s2", above: null, below: null } },
  ]);
});

test("others' changes show once a Task is put back, also by going elsewhere", async () => {
  const { refresh } = setup();
  const [first, second, third] = list.tasks;
  focus("Task WEB-1");
  press(" ");
  press("ArrowRight");
  await refresh({ ...list, tasks: [first, third] });
  expect(board().Todo).toEqual(["WEB-2"]);
  press("Escape");
  expect(board().Todo).toEqual(["WEB-1"]);

  press(" ");
  press("ArrowRight");
  await refresh({ ...list, tasks: [first, second, third] });
  expect(board().Todo).toEqual([]);
  const field = screen.getByRole("textbox");
  act(() => field.focus());
  expect(said()).toBe("Put back WEB-1: Todo, 1 of 2.");
  expect(board().Todo).toEqual(["WEB-1", "WEB-2"]);
  expect(document.activeElement).toBe(field);
});

test.each([
  ["Escape", "Put back"],
  [" ", "Dropped"],
])(
  "a Task that someone else moved while it was held keeps the focus: %j",
  async (key, verb) => {
    const { sent, refresh } = setup();
    focus("Task WEB-1");
    press(" ");
    const [first, second, third] = list.tasks;
    await refresh({
      ...list,
      tasks: [second, { ...first, statusId: "s3" }, third],
    });
    press(key);
    await waitFor(() => expect(board().Done).toEqual(["WEB-1", "WEB-3"]));
    expect(said()).toBe(`${verb} WEB-1: Done, 1 of 2.`);
    expect(document.activeElement).toHaveProperty("textContent", "Task WEB-1");
    expect(sent).toEqual([]);
  },
);

test("a Task that moves to a hidden Status doesn't get the focus later", async () => {
  const { sent, refresh } = setup("?status=Todo&status=In+Review");
  fireEvent.click(moveTo("WEB-1"));
  fireEvent.click(await screen.findByRole("menuitemradio", { name: "Done" }));
  await waitFor(() => expect(sent).toHaveLength(1));
  await waitFor(() => expect(board().Todo).toEqual(["WEB-2"]));

  // Showing it again is another matter, a while later.
  focus("Task WEB-2");
  fireEvent.click(screen.getByRole("button", { name: "Clear filters" }));
  // The page only notices the address when it's drawn again.
  const [first, second, third] = list.tasks;
  await refresh({
    ...list,
    tasks: [first, second, { ...third, title: "New" }],
  });
  await waitFor(() => expect(board().Done).toEqual(["New", "WEB-1"]));
  expect(document.activeElement).toHaveProperty("textContent", "Task WEB-2");
});

test("a Task that disappears while it's held is let go", async () => {
  const { sent, refresh } = setup();
  focus("Task WEB-1");
  press(" ");
  await refresh({ ...list, tasks: list.tasks.slice(1) });
  expect(board().Todo).toEqual(["WEB-2"]);

  focus("Task WEB-2");
  press(" ");
  press(" ");
  expect(said()).toBe("Picked up WEB-2: Todo, 1 of 1.");
  await act(async () => {});
  expect(sent).toEqual([]);
});

test("a deleted Status goes at once, also with a held Task in it", async () => {
  const { refresh } = setup();
  focus("Task WEB-1");
  press(" ");
  press("ArrowRight");
  const [todo, , done] = list.statuses;
  await refresh({ ...list, statuses: [todo, done] });
  expect(Object.keys(board())).toEqual(["Todo", "Done"]);
});

test("on a sorted board only the Status can change", async () => {
  const { sent } = setup("?sort=priority");
  expect(board().Todo).toEqual(["WEB-2", "WEB-1"]);
  expect(screen.queryByText(/^Sorted by Priority/)).not.toBeNull();

  focus("Task WEB-1");
  press(" ");
  press("ArrowUp");
  expect(said()).toMatch(/^Sorted by Priority. You can move Tasks between/);
  press(" ");
  expect(said()).toBe("Dropped WEB-1: Todo, 2 of 2.");
  press(" ");
  press("ArrowRight");
  press("ArrowRight");
  // Lower than what's there, so it shows below it.
  expect(said()).toBe("Moved WEB-1: Done, 2 of 2.");
  press(" ");
  await waitFor(() => expect(sent).toHaveLength(1));
  expect(sent[0].fields).toEqual({ statusId: "s3", above: null, below: null });
  expect(board().Done).toEqual(["WEB-3", "WEB-1"]);
});

test("on a filtered board a Task goes next to those that are shown", async () => {
  const { sent } = setup("?priority=low&priority=high&status=Todo&status=Done");
  expect(board()).toEqual({ Todo: ["WEB-1"], Done: ["WEB-3"] });
  expect(screen.getByText(/fit the filters/).textContent).toBe(
    "2 of 3 Tasks fit the filters.",
  );
  // The menu still leads everywhere.
  fireEvent.click(moveTo("WEB-1"));
  const choices = await screen.findAllByRole("menuitemradio");
  expect(choices.map(({ textContent }) => textContent)).toEqual([
    "Todo",
    "In Review",
    "Done",
  ]);
  expect(choices[0].getAttribute("aria-checked")).toBe("true");
  press("Escape");
  await waitFor(() => expect(document.activeElement).toBe(moveTo("WEB-1")));
  focus("Task WEB-1");
  press(" ");
  press("ArrowRight");
  press("ArrowDown");
  press(" ");
  await waitFor(() => expect(sent).toHaveLength(1));
  expect(sent[0].fields).toEqual({
    statusId: "s3",
    above: "WEB-3",
    below: null,
  });
});

test("in an Archived Project nothing can be moved or added", () => {
  setup("", true);
  expect(board().Todo).toEqual(["WEB-1", "WEB-2"]);
  expect(screen.queryByRole("button", { name: /^Move/ })).toBeNull();
  expect(screen.queryByRole("textbox")).toBeNull();
  focus("Task WEB-1");
  press(" ");
  expect(said()).toBe("");
  expect(
    screen.queryByRole("button", { name: "Restore Project" }),
  ).not.toBeNull();
});
