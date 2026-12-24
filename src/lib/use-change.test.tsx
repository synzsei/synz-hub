import {
  QueryClient,
  QueryClientProvider,
  useIsMutating,
} from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";

import { type Change, useInstantChange } from "@/lib/use-change";
import { useLive } from "@/lib/use-live";

afterEach(() => {
  vi.unstubAllGlobals();
});

/**
 * A server that holds a list of words. Every request waits for `answer`, so a
 * test decides what happens when.
 */
function setup() {
  let words = ["saved"];
  const waiting: (() => void)[] = [];
  let mode: "works" | "refuses" | "offline" = "works";
  vi.stubGlobal("fetch", async (_path: string, init?: RequestInit) => {
    if (!init?.method) return Response.json(words);
    await new Promise<void>((resolve) => waiting.push(resolve));
    if (mode === "offline") throw new TypeError("Failed to fetch");
    if (mode === "refuses") {
      return Response.json({ message: "Not today." }, { status: 400 });
    }
    words = [...words, JSON.parse(String(init.body)).word];
    return Response.json(null);
  });

  const client = new QueryClient();
  client.setQueryData(["/words"], words);
  const { result } = renderHook(
    () => ({
      words: useLive<string[]>("/words"),
      isSaved: useIsMutating() === 0,
      ...useInstantChange(),
    }),
    {
      wrapper: ({ children }) => (
        <QueryClientProvider client={client}>{children}</QueryClientProvider>
      ),
    },
  );
  const add = (word: string): Change => ({
    method: "POST",
    path: "/words",
    fields: { word },
    edits: [{ path: "/words", apply: (words) => [...words, word] }],
  });
  return {
    page: result,
    add: (word: string) =>
      act(async () => void result.current.change(add(word))),
    answer: async (how: typeof mode = "works") => {
      mode = how;
      await waitFor(() => expect(waiting).not.toHaveLength(0));
      await act(async () => waiting.shift()!());
    },
    others: (word: string) => (words = [...words, word]),
  };
}

test("a change shows right away and stays once it's saved", async () => {
  const { page, add, answer, others } = setup();
  await add("new");
  await waitFor(() => expect(page.current.words).toEqual(["saved", "new"]));

  others("someone else's");
  await answer();
  await waitFor(() =>
    expect(page.current.words).toEqual(["saved", "someone else's", "new"]),
  );
  expect(page.current.outcome).toBeUndefined();
});

test.each([
  ["refuses", "Not today."],
  ["offline", "Couldn't reach Synz Hub. Check your connection and try again."],
] as const)(
  "if the server %s, the change is undone with a message",
  async (how, message) => {
    const { page, add, answer } = setup();
    await add("new");
    await waitFor(() => expect(page.current.words).toContain("new"));
    await answer(how);
    await waitFor(() => expect(page.current.outcome?.children).toBe(message));
    expect(page.current.words).toEqual(["saved"]);
  },
);

test("a refused change doesn't undo the next one", async () => {
  const { page, add, answer } = setup();
  await add("first");
  await add("second");
  await waitFor(() =>
    expect(page.current.words).toEqual(["saved", "first", "second"]),
  );

  await answer("refuses");
  await waitFor(() => expect(page.current.words).toEqual(["saved", "second"]));
  await answer();
  // From here on it comes from the server.
  await waitFor(() => expect(page.current.isSaved).toBe(true));
  expect(page.current.words).toEqual(["saved", "second"]);
});
