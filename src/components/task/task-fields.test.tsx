import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";

import { TaskFields } from "@/components/task/task-fields";
import type { Task } from "@/server/data/tasks";

afterEach(() => vi.unstubAllGlobals());

const statuses = [
  { id: "s1", name: "Todo", category: "not started" },
  { id: "s2", name: "Done", category: "done" },
];
const task = {
  key: "WEB-1",
  status: statuses[0],
  statuses,
  assignee: null,
  members: [],
  priority: "none",
  dueDate: null,
  project: { prefix: "WEB" },
} as unknown as Task;

test("a second field chosen while the first is being saved is saved too", async () => {
  const sent: unknown[] = [];
  const answers: (() => void)[] = [];
  vi.stubGlobal("fetch", (_path: string, { body }: { body: string }) => {
    sent.push(JSON.parse(body));
    return new Promise((resolve) =>
      answers.push(() => resolve(new Response("{}"))),
    );
  });
  render(
    <QueryClientProvider client={new QueryClient()}>
      <TaskFields linkName="acme" task={task} />
    </QueryClientProvider>,
  );

  const choose = async (label: string, name: string) => {
    fireEvent.click(screen.getByLabelText(label));
    fireEvent.click(await screen.findByRole("menuitemradio", { name }));
  };
  await choose("Priority", "High");
  await choose("Status", "Done");
  await vi.waitFor(() => expect(sent).toEqual([{ priority: "high" }]));
  answers[0]();
  await vi.waitFor(() =>
    expect(sent).toEqual([{ priority: "high" }, { statusId: "s2" }]),
  );
  answers[1]();
});
