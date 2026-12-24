import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";

import { Trash } from "@/components/workspace/trash";
import { apiPaths } from "@/lib/api-paths";
import type { Role } from "@/lib/permissions";
import type { TrashItem } from "@/server/data/trash";

afterEach(() => vi.unstubAllGlobals());

const project = {
  name: "Website",
  prefix: "WEB",
  color: "blue" as const,
  isArchived: false,
};
const times = {
  trashedAt: "2027-01-05T10:00:00.000Z",
  goneAt: "2027-02-04T10:00:00.000Z",
  by: { userId: "u2", name: "Sam" },
};
const items: TrashItem[] = [
  { kind: "project", project, taskCount: 1, ...times },
  {
    kind: "task",
    key: "WEB-1",
    title: "Dig",
    project,
    blockedBy: "trash",
    ...times,
  },
  {
    kind: "task",
    key: "APP-1",
    title: "Code",
    project: { ...project, name: "Apps", prefix: "APP" },
    blockedBy: null,
    ...times,
    by: null,
  },
];

function setup(role: Role) {
  const sent: unknown[] = [];
  const data: Record<string, unknown> = {
    [apiPaths.workspace("acme")]: { name: "Acme", role },
    [apiPaths.trash("acme")]: items,
  };
  vi.stubGlobal("fetch", (path: string, init?: RequestInit) => {
    if (!init?.method) return Promise.resolve(Response.json(data[path]));
    sent.push([init.method, path, JSON.parse(String(init.body))]);
    return new Promise(() => {});
  });
  const client = new QueryClient();
  for (const path in data) client.setQueryData([path], data[path]);
  render(
    <QueryClientProvider client={client}>
      <Trash linkName="acme" />
    </QueryClientProvider>,
  );
  return sent;
}
const buttons = () =>
  screen.getAllByRole("button").map(({ textContent }) => textContent);

test("a Contributor restores Tasks, and sees why one can't be", async () => {
  const sent = setup("contributor");
  expect(buttons()).toEqual(["Restore Code"]);
  expect(
    screen.getAllByRole("listitem").map(({ textContent }) => textContent),
  ).toEqual([
    expect.stringMatching(
      /Website.*With 1 Task\. Deleted by Sam on Jan \d.*Gone for good on Feb \d/,
    ),
    expect.stringContaining(
      "To restore it, first restore Website, which is in the Trash too.",
    ),
    expect.stringContaining("Deleted by Deleted User"),
  ]);

  fireEvent.click(screen.getByRole("button", { name: /^Restore/ }));
  await waitFor(() => expect(screen.getAllByRole("listitem")).toHaveLength(2));
  expect(sent).toEqual([
    ["POST", "/api/workspaces/acme/trash/tasks/APP-1/restore", {}],
  ]);
});

test("emptying the Trash asks first", async () => {
  const sent = setup("owner");
  expect(buttons()).toEqual(["Empty Trash", "Restore Website", "Restore Code"]);
  fireEvent.click(screen.getByRole("button", { name: "Empty Trash" }));
  await screen.findByText(/^3 items are deleted right away/);
  expect(sent).toEqual([]);
  fireEvent.click(screen.getByRole("button", { name: "Delete for good" }));
  await screen.findByText("Nothing in the Trash.");
  expect(sent).toEqual([
    ["DELETE", "/api/workspaces/acme/trash", { upTo: times.trashedAt }],
  ]);
});
