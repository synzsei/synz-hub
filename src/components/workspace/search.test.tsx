import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";

import { Search } from "@/components/workspace/search";
import type { SearchResult } from "@/server/data/search";

const router = vi.hoisted(() => ({ push: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => router }));

const project = {
  name: "Website",
  prefix: "WEB",
  color: "blue" as const,
  isArchived: false,
};
const task = {
  kind: "task" as const,
  title: "Fix the form",
  status: "Todo",
  category: "not started" as const,
  project,
  excerpt: null,
  commentId: null,
};
const results: SearchResult[] = [
  { kind: "project", ...project },
  { ...task, key: "WEB-1", foundIn: "title" },
  {
    ...task,
    key: "WEB-2",
    foundIn: "comment",
    excerpt: [
      { text: "What ", isMatch: false },
      { text: "form", isMatch: true },
    ],
    commentId: "c1",
  },
];

let asked: string[];
beforeEach(() => {
  asked = [];
  // jsdom doesn't lay pages out, so it can't scroll.
  Element.prototype.scrollIntoView = vi.fn();
  vi.stubGlobal("fetch", async (path: string) => {
    asked.push(path);
    return Response.json(path.endsWith("q=nothing") ? [] : results);
  });
  render(
    <QueryClientProvider client={new QueryClient()}>
      <Search linkName="acme" />
    </QueryClientProvider>,
  );
});
afterEach(() => {
  vi.unstubAllGlobals();
  router.push.mockClear();
});

const type = (value: string) =>
  fireEvent.change(screen.getByRole("combobox"), { target: { value } });
const press = (key: string) =>
  fireEvent.keyDown(screen.getByRole("combobox"), { key });
const options = () =>
  screen.queryAllByRole("option").map(({ textContent }) => textContent);
const active = () =>
  screen.queryByRole("option", { selected: true })?.textContent;

test.each([{ metaKey: true }, { ctrlKey: true }])(
  "%o and K open it, and it works by keyboard",
  async (modifier) => {
    expect(fireEvent.keyDown(document.body, { key: "k", ...modifier })).toBe(
      false,
    );
    type("form");
    await waitFor(() =>
      expect(options()).toEqual([
        "WebsiteProject",
        "WEB-1Fix the formTodo",
        "WEB-2Fix the formTodoComment: What form",
      ]),
    );
    expect(active()).toBe("WebsiteProject");
    press("ArrowUp");
    expect(active()).toMatch(/^WEB-2/);
    press("Enter");
    expect(router.push).toHaveBeenCalledWith("/acme/WEB-2#comment-c1");
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  },
);

test("it waits until someone stops typing, and says when there's nothing", async () => {
  expect(fireEvent.keyDown(document.body, { key: "k" })).toBe(true);
  expect(screen.queryByRole("dialog")).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: /^Search/ }));
  for (const text of ["n", "not", "nothing"]) type(text);
  await screen.findByText("Nothing found for “nothing”.");
  expect(asked).toEqual(["/api/workspaces/acme/search?q=nothing"]);
  type("  ?");
  await waitFor(() => expect(screen.queryByText(/Nothing found/)).toBeNull());
  expect(asked).toHaveLength(1);
});
