import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";

import { MarkdownField } from "@/components/markdown-field";

afterEach(() => vi.unstubAllGlobals());

const id = (n: number) => `0000000${n}-0000-4000-8000-000000000000`;
const members = ["Dana Reyes", "Sam Okafor", "Dan Lee"].map((name, i) => ({
  userId: id(i + 1),
  name,
  email: `${i}@example.com`,
}));

async function setup(props = {}) {
  vi.stubGlobal("fetch", async () => Response.json(members));
  const { container } = render(
    <QueryClientProvider client={new QueryClient()}>
      <MarkdownField
        linkName="acme"
        label="Comment"
        name="text"
        maxLength={1000}
        {...props}
      />
    </QueryClientProvider>,
  );
  const area = screen.getByRole<HTMLTextAreaElement>("textbox");
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve));
  });
  return {
    area,
    type: (value: string) => {
      fireEvent.change(area, { target: { value } });
      fireEvent.select(area);
    },
    press: (key: string) => fireEvent.keyDown(area, { key }),
    suggested: () =>
      screen.queryAllByRole("option").map(({ textContent }) => textContent),
    active: () =>
      document.getElementById(area.getAttribute("aria-activedescendant")!)
        ?.textContent,
    saved: () =>
      container.querySelector<HTMLInputElement>("input[name=text]")!.value,
  };
}

test("typing @ suggests Members, and works by keyboard", async () => {
  const { area, type, press, suggested, active, saved } = await setup();
  type("Ask @");
  expect(suggested()).toEqual(["Dan Lee", "Dana Reyes", "Sam Okafor"]);
  type("Ask @dan");
  expect(suggested()).toEqual(["Dan Lee", "Dana Reyes"]);
  expect(active()).toBe("Dan Lee");
  press("ArrowDown");
  expect(active()).toBe("Dana Reyes");
  press("ArrowDown");
  press("ArrowUp");
  press("Enter");
  expect(area.value).toBe("Ask @Dana Reyes ");
  expect(suggested()).toEqual([]);
  expect(saved()).toBe(`Ask @{${id(1)}} `);
});

test("what's typed right after a Mention comes after it", async () => {
  const { area, type, press } = await setup();
  type("Ask @sam to dig");
  area.setSelectionRange("Ask @sam".length, "Ask @sam".length);
  fireEvent.select(area);
  press("Enter");
  // At once, because the next key may come before anything that waits.
  expect(area.value).toBe("Ask @Sam Okafor to dig");
  expect(area.selectionStart).toBe("Ask @Sam Okafor ".length);
  expect(area.selectionEnd).toBe("Ask @Sam Okafor ".length);
});

test("Escape closes the suggestions, and Enter is a new line again", async () => {
  const { type, press, suggested } = await setup();
  type("@sam");
  press("Escape");
  expect(suggested()).toEqual([]);
  expect(press("Enter")).toBe(true);
  type("@sam o");
  expect(suggested()).toEqual([]);
  // The next one is suggested again.
  type("@sam o, @sam");
  expect(suggested()).toEqual(["Sam Okafor"]);
});

test("a saved text is edited by name, and keeps who it mentions", async () => {
  const text = `@{${id(1)}} and @{${id(9)}}`;
  const { area, saved } = await setup({
    defaultValue: text,
    mentions: [{ userId: id(1), name: "Dana Reyes" }],
  });
  expect(area.value).toBe("@Dana Reyes and @Deleted User");
  expect(saved()).toBe(text);

  fireEvent.click(screen.getByRole("button", { name: "Preview" }));
  expect(screen.getByRole("region").textContent).toBe(
    "@Dana Reyes and @Deleted User",
  );
});
