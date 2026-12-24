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

import { TaskBoard } from "@/components/task/task-board";
import { apiPaths } from "@/lib/api-paths";
import type { TaskList } from "@/server/data/tasks";

afterEach(() => {
  vi.unstubAllGlobals();
});

const list: TaskList = {
  statuses: [
    { id: "s1", name: "Todo", category: "not started" },
    { id: "s2", name: "In Review", category: "active" },
    { id: "s3", name: "Done", category: "done" },
  ],
  tasks: [
    ["WEB-1", "s1"],
    ["WEB-2", "s1"],
    ["WEB-3", "s3"],
  ].map(([key, statusId]) => ({
    key,
    statusId,
    title: `Task ${key}`,
    assignee: null,
    priority: "none",
    dueDate: null,
  })),
};

/** Shows the board. The server never answers, unless `refuse` is called. */
function setup() {
  const sent: { path: string; fields: unknown }[] = [];
  let refuse = () => {};
  vi.stubGlobal("fetch", (path: string, init?: RequestInit) => {
    if (!init?.method) return Promise.resolve(Response.json(list));
    sent.push({ path, fields: JSON.parse(String(init.body)) });
    return new Promise((resolve) => {
      refuse = () =>
        resolve(Response.json({ message: "Not today." }, { status: 400 }));
    });
  });
  const client = new QueryClient();
  const path = [apiPaths.tasks("acme", "WEB")];
  client.setQueryData(path, list);
  render(
    <QueryClientProvider client={client}>
      <TaskBoard linkName="acme" prefix="WEB" />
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
  const menu = screen.getByRole("combobox", { name: "Move WEB-1 to" });
  menu.focus();
  fireEvent.change(menu, { target: { value: "s3" } });

  await waitFor(() => expect(board().Done).toEqual(["WEB-3", "WEB-1"]));
  expect(document.activeElement).toBe(
    screen.getByRole("combobox", { name: "Move WEB-1 to" }),
  );
  await waitFor(() => expect(sent).toHaveLength(1));

  await refuse();
  expect((await screen.findByRole("alert")).textContent).toBe("Not today.");
  expect(board().Todo).toEqual(["WEB-1", "WEB-2"]);
});

test("a refresh doesn't interrupt a move", async () => {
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
    Todo: [],
    "In Review": ["WEB-2", "WEB-1"],
    Done: ["WEB-3"],
  });
  press("ArrowUp");
  press(" ");
  await waitFor(() =>
    expect(sent).toMatchObject([
      { fields: { statusId: "s2", above: null, below: "WEB-2" } },
    ]),
  );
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
