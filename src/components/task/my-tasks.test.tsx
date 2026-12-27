import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";

import { MyTasks } from "@/components/task/my-tasks";
import { apiPaths } from "@/lib/api-paths";
import type { MyTasks as Tasks } from "@/server/data/tasks";

vi.mock("next/navigation", () => ({
  usePathname: () => window.location.pathname,
  useSearchParams: () => new URLSearchParams(window.location.search),
}));
afterEach(() => {
  vi.unstubAllGlobals();
  window.history.replaceState(null, "", "/");
});

const statuses = (prefix: string) => [
  { id: `${prefix}1`, name: "Todo", category: "not started" as const },
  { id: `${prefix}2`, name: "Done", category: "done" as const },
];
const list: Tasks = {
  projects: [
    {
      name: "Apps",
      prefix: "APP",
      color: "red",
      isArchived: false,
      statuses: statuses("APP"),
    },
    {
      name: "Web",
      prefix: "WEB",
      color: "blue",
      isArchived: false,
      statuses: statuses("WEB"),
    },
  ],
  members: [{ userId: "u1", name: "Dana" }],
  tasks: (
    [
      ["APP", 1, 1, null],
      ["WEB", 1, 1, "2020-01-01"],
      ["WEB", 2, 2, "2020-01-01"],
    ] as const
  ).map(([prefix, number, status, dueDate]) => ({
    key: `${prefix}-${number}`,
    title: "Task",
    prefix,
    statusId: `${prefix}${status}`,
    assignee: { userId: "u1", name: "Dana" },
    priority: "none",
    dueDate,
    createdAt: "2027-01-05T10:00:00.000Z",
    updatedAt: "2027-01-05T10:00:00.000Z",
  })),
};

function setup(query = "") {
  window.history.replaceState(null, "", `/${query}`);
  const sent: unknown[] = [];
  vi.stubGlobal("fetch", (path: string, init?: RequestInit) => {
    if (!init?.method) return Promise.resolve(Response.json(list));
    sent.push([path, JSON.parse(String(init.body))]);
    return new Promise(() => {});
  });
  const client = new QueryClient();
  client.setQueryData([apiPaths.myTasks("acme")], list);
  render(
    <QueryClientProvider client={client}>
      <MyTasks linkName="acme" />
    </QueryClientProvider>,
  );
  return sent;
}

const shown = () =>
  screen.queryAllByRole("link").map(({ textContent }) => textContent);

test.each([
  // Finished Tasks are hidden at first. An Overdue one says so.
  ["", ["APP-1Task", "WEB-1TaskOverdue: Jan 1, 2020"]],
  [
    "?finished=show",
    ["APP-1Task", "WEB-1TaskOverdue: Jan 1, 2020", "WEB-2TaskJan 1, 2020"],
  ],
  ["?status=Done", ["WEB-2TaskJan 1, 2020"]],
  ["?project=APP", ["APP-1Task"]],
  ["?project=GONE&due=overdue", ["WEB-1TaskOverdue: Jan 1, 2020"]],
  ["?sort=due", ["WEB-1TaskOverdue: Jan 1, 2020", "APP-1Task"]],
])("the address %s shows the right Tasks", (query, tasks) => {
  setup(query);
  expect(shown()).toEqual(tasks);
});

test("a Task is edited in the list, and stays there until that's over", async () => {
  const sent = setup();
  fireEvent.click(screen.getByRole("button", { name: /Edit ?WEB-1/ }));
  fireEvent.click(screen.getByLabelText("Status"));
  fireEvent.click(await screen.findByRole("menuitemradio", { name: "Done" }));
  await waitFor(() => expect(shown()[1]).toBe("WEB-1TaskJan 1, 2020"));
  expect(sent).toEqual([
    ["/api/workspaces/acme/tasks/WEB-1", { statusId: "WEB2" }],
  ]);
  fireEvent.click(screen.getByRole("button", { name: /Close ?WEB-1/ }));
  expect(shown()).toEqual(["APP-1Task"]);
});
