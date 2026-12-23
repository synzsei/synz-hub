import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";

import { TaskView } from "@/components/task/task-view";
import { apiPaths } from "@/lib/api-paths";
import type { Task } from "@/server/data/tasks";

vi.mock("next/navigation", () => ({ useRouter: () => ({}) }));
afterEach(() => vi.unstubAllGlobals());

const status = { id: "s1", name: "Todo", category: "not started" as const };
const task: Task = {
  key: "WEB-1",
  title: "Old title",
  description: "",
  status,
  statuses: [status],
  assignee: null,
  members: [],
  priority: "none",
  dueDate: null,
  project: { name: "Website", prefix: "WEB", color: "blue" },
};

test("a new title shows right away, and comes back to the form if it's refused", async () => {
  let refuse = () => {};
  vi.stubGlobal("fetch", async (path: string, init?: RequestInit) => {
    if (!init?.method) {
      return Response.json(path.endsWith("projects") ? [] : task);
    }
    await new Promise<void>((resolve) => (refuse = resolve));
    return Response.json({ message: "Not today." }, { status: 400 });
  });
  const client = new QueryClient();
  client.setQueryData([apiPaths.task("acme", "WEB-1")], task);
  client.setQueryData([apiPaths.projects("acme")], []);
  render(
    <QueryClientProvider client={client}>
      <TaskView linkName="acme" taskKey="WEB-1" />
    </QueryClientProvider>,
  );

  fireEvent.click(screen.getByRole("button", { name: "Edit title" }));
  const field = () => screen.getByRole("textbox", { name: "Title" });
  fireEvent.change(field(), { target: { value: "New title" } });
  fireEvent.click(screen.getByRole("button", { name: "Save title" }));
  await screen.findByRole("heading", { name: "New title" });
  expect(screen.queryByRole("textbox", { name: "Title" })).toBeNull();

  await act(async () => refuse());
  await screen.findByText("Not today.");
  expect(field()).toHaveProperty("value", "New title");
  expect(screen.queryByRole("heading", { name: "New title" })).toBeNull();
});

test("a Task that someone moved to another Project still shows edits right away", async () => {
  vi.stubGlobal("fetch", () => new Promise(() => {}));
  const client = new QueryClient();
  client.setQueryData([apiPaths.task("acme", "OLD-7")], task);
  client.setQueryData([apiPaths.projects("acme")], []);
  render(
    <QueryClientProvider client={client}>
      <TaskView linkName="acme" taskKey="OLD-7" />
    </QueryClientProvider>,
  );

  fireEvent.click(screen.getByRole("button", { name: "Edit title" }));
  fireEvent.change(screen.getByRole("textbox", { name: "Title" }), {
    target: { value: "New title" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Save title" }));
  await screen.findByRole("heading", { name: "New title" });
});
