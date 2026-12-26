import {
  QueryClient,
  QueryClientProvider,
  useIsMutating,
} from "@tanstack/react-query";
import { act, fireEvent, renderHook, waitFor } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";

import { type Change, useInstantChange } from "@/lib/use-change";
import { useLive } from "@/lib/use-live";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
  document.body.replaceChildren();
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
  const add = (word: string, isShown: boolean): Change => ({
    method: "POST",
    path: "/words",
    fields: { word },
    edits: isShown
      ? [{ path: "/words", apply: (words) => [...words, word] }]
      : undefined,
  });
  return {
    page: result,
    add: (word: string, isShown = true) =>
      act(async () => void result.current.change(add(word, isShown))),
    answer: async (how: typeof mode = "works") => {
      mode = how;
      await waitFor(() => expect(waiting).not.toHaveLength(0));
      await act(async () => waiting.shift()!());
    },
    others: (word: string) => (words = [...words, word]),
    refresh: () =>
      act(async () => {
        await client.invalidateQueries();
        // It tells the page a moment later.
        await new Promise((resolve) => setTimeout(resolve));
      }),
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

/** A form that someone types in. */
function typing() {
  const form = document.body.appendChild(document.createElement("form"));
  const field = form.appendChild(document.createElement("textarea"));
  field.focus();
  const type = () => act(async () => void fireEvent.keyDown(field));
  return { form, field, type };
}

test.each([
  ["the field loses focus", ({ field }) => field.blur()],
  ["the form is sent", ({ form }) => fireEvent.submit(form)],
  ["no key is pressed for 5 seconds", () => vi.advanceTimersByTime(1_000)],
] as [string, (typed: ReturnType<typeof typing>) => void][])(
  "others' changes wait while someone types, until %s",
  async (_, stop) => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const { page, others, refresh } = setup();
    const typed = typing();
    await typed.type();
    await act(async () => vi.advanceTimersByTime(3_000));
    await typed.type();
    others("someone else's");
    await refresh();
    await act(async () => vi.advanceTimersByTime(4_100));
    expect(page.current.words).toEqual(["saved"]);

    await act(async () => stop(typed));
    expect(page.current.words).toEqual(["saved", "someone else's"]);
  },
);

test("the viewer's own changes never wait", async () => {
  const { page, add, answer, others } = setup();
  const { field, type } = typing();
  await add("shown at once");
  await type();
  await waitFor(() =>
    expect(page.current.words).toEqual(["saved", "shown at once"]),
  );
  others("someone else's");
  await answer();
  await waitFor(() => expect(page.current.isSaved).toBe(true));
  expect(page.current.words).toEqual(["saved", "shown at once"]);

  // This one can't be told from others' changes, so it brings those along.
  await add("shown once it's saved", false);
  await answer();
  const all = [
    "saved",
    "someone else's",
    "shown at once",
    "shown once it's saved",
  ];
  await waitFor(() => expect(page.current.words).toEqual(all));
  act(() => field.blur());
  expect(page.current.words).toEqual(all);
});
