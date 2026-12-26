import {
  QueryClient,
  QueryClientProvider,
  useIsMutating,
} from "@tanstack/react-query";
import { act, fireEvent, renderHook, waitFor } from "@testing-library/react";
import { Activity } from "react";
import { afterEach, expect, test, vi } from "vitest";

import { type Change, useInstantChange } from "@/lib/use-change";
import { useLive } from "@/lib/use-live";
import { useIsWaiting } from "@/lib/use-waiting";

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
  let isShown = true;
  client.setQueryData(["/words"], words);
  const { result, rerender } = renderHook(
    () => ({
      words: useLive<string[]>("/words"),
      isSaved: useIsMutating() === 0,
      ...useInstantChange(),
    }),
    {
      // Next.js keeps a page like this after someone leaves it.
      wrapper: ({ children }) => (
        <QueryClientProvider client={client}>
          <Activity mode={isShown ? "visible" : "hidden"}>{children}</Activity>
        </QueryClientProvider>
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
    show: (isNow: boolean) =>
      act(async () => {
        isShown = isNow;
        rerender();
      }),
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

test("others' changes also wait until a press that ends typing is over", async () => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  const { page, others, refresh } = setup();
  const { field, type } = typing();
  const button = document.body.appendChild(document.createElement("button"));
  const words = () => page.current.words;
  await type();
  others("first");
  await refresh();
  const press = () =>
    act(async () => {
      fireEvent.mouseDown(button);
      field.blur();
    });
  await press();
  expect(words()).toEqual(["saved"]);
  await act(async () => {
    fireEvent.mouseUp(button);
    vi.advanceTimersByTime(1);
  });
  expect(words()).toEqual(["saved", "first"]);

  // If the browser never says that it's over, they don't wait forever.
  field.focus();
  await type();
  others("second");
  await refresh();
  await press();
  await act(async () => vi.advanceTimersByTime(4_900));
  expect(words()).toEqual(["saved", "first"]);
  await act(async () => vi.advanceTimersByTime(200));
  expect(words()).toEqual(["saved", "first", "second"]);
});

test("a key that closes its own field isn't typing any more", async () => {
  const { page, others, refresh } = setup();
  const { field } = typing();
  // As in search, where Enter or Escape gives the focus back at once.
  field.addEventListener("keydown", () => field.blur());
  await act(async () => void fireEvent.keyDown(field, { key: "Enter" }));
  others("someone else's");
  await refresh();
  expect(page.current.words).toEqual(["saved", "someone else's"]);
});

test("a page that's shown again has the newest, also while someone types", async () => {
  const { page, others, refresh, show } = setup();
  // Something else goes on being shown, like the sidebar.
  renderHook(() => useIsWaiting());
  await show(false);
  others("while it was away");
  await refresh();
  const { type } = typing();
  await type();
  await show(true);
  const now = ["saved", "while it was away"];
  await waitFor(() => expect(page.current.words).toEqual(now));
});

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
