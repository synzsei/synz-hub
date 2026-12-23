import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";

import { TaskTimeline } from "@/components/task/task-timeline";
import { apiPaths } from "@/lib/api-paths";
import type { Role } from "@/lib/permissions";
import type { TimelineItem } from "@/server/data/timeline";

afterEach(() => vi.unstubAllGlobals());

const dana = { userId: "u1", name: "Dana" };
const sam = { userId: "u2", name: "Sam" };
const at = "2027-01-05T10:00:00.000Z";
const items: TimelineItem[] = [
  {
    kind: "activity",
    id: 1,
    field: "status",
    oldValue: "Todo",
    newValue: "Done",
    by: dana,
    at,
  },
  {
    kind: "comment",
    id: "c1",
    text: "Hi @{00000001-0000-4000-8000-000000000000}",
    mentions: [{ userId: "00000001-0000-4000-8000-000000000000", name: "Al" }],
    by: sam,
    at,
    isEdited: true,
  },
  {
    kind: "comment",
    id: "c2",
    text: "Bye @{00000002-0000-4000-8000-000000000000}",
    mentions: [],
    by: null,
    at,
    isEdited: false,
  },
];

function setup(role: Role) {
  let answer = () => {};
  const data: Record<string, unknown> = {
    [apiPaths.workspace("acme")]: { name: "Acme", role },
    [apiPaths.timeline("acme", "WEB-1")]: items,
  };
  vi.stubGlobal("fetch", async (path: string, init?: RequestInit) => {
    if (!init?.method) return Response.json(data[path] ?? []);
    await new Promise<void>((resolve) => (answer = resolve));
    return Response.json({ message: "Not today." }, { status: 400 });
  });
  const client = new QueryClient();
  for (const path in data) client.setQueryData([path], data[path]);
  render(
    <QueryClientProvider client={client}>
      <TaskTimeline linkName="acme" taskKey="WEB-1" viewer={dana} />
    </QueryClientProvider>,
  );
  return { refuse: () => act(async () => answer()) };
}

const timeline = () =>
  screen
    .getAllByRole("listitem")
    .map((item) => item.textContent!.replace(/Jan 5.*M/, "TIME"));

test("reads as sentences, and only shows what the viewer may do", () => {
  setup("contributor");
  expect(timeline()).toEqual([
    "Dana moved this from Todo to Done TIME",
    expect.stringContaining("SamTIMEeditedHi @Al"),
    expect.stringContaining("Deleted UserTIMEBye @Deleted User"),
  ]);
  expect(screen.queryByRole("button", { name: /this Comment/ })).toBeNull();
});

test("an Admin can delete anyone's Comment, but not edit it", () => {
  setup("admin");
  expect(screen.getAllByRole("button", { name: /^Delete/ })).toHaveLength(2);
  expect(screen.queryByRole("button", { name: /^Edit/ })).toBeNull();
});

test("a new Comment shows right away, and stays in the form if it's refused", async () => {
  const { refuse } = setup("contributor");
  const field = screen.getByRole("textbox", { name: "New Comment" });
  fireEvent.change(field, { target: { value: "On it" } });
  fireEvent.click(screen.getByRole("button", { name: "Comment" }));
  await vi.waitFor(() => expect(timeline()[3]).toMatch(/^Dana.*On it$/));

  await refuse();
  await screen.findByText("Not today.");
  expect(timeline()).toHaveLength(3);
  expect(field).toHaveProperty("value", "On it");
});
