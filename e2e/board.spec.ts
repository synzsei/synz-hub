import type { Locator, Page } from "@playwright/test";

import { createProject, expect, field, newWorkspace, test } from "./fixtures";

const column = (page: Page, name: string) =>
  page.getByRole("region", { name: new RegExp(`^${name} `) });
const cards = (page: Page, name: string) =>
  column(page, name).getByRole("listitem").getByRole("link");

async function addTasks(page: Page, ...titles: string[]) {
  for (const title of titles) {
    await field(page, "New Task").fill(title);
    await page.getByRole("button", { name: "Add Task" }).click();
    await expect(field(page, "New Task")).toHaveValue("");
  }
}

/** Drags with the mouse, in steps, like a person would. */
async function drag(page: Page, from: Locator, to: Locator, below = 0) {
  const [start, end] = [await from.boundingBox(), await to.boundingBox()];
  await page.mouse.move(start!.x + 20, start!.y + 8);
  await page.mouse.down();
  await page.mouse.move(end!.x + 30, end!.y + 8, { steps: 12 });
  await page.mouse.move(end!.x + 30, end!.y + 8 + below, { steps: 4 });
}

test("drag Tasks on the board, and see the same order after a refresh", async ({
  page,
}) => {
  const linkName = await newWorkspace(page);
  await createProject(page, linkName, "Planting", "PLANT");
  await addTasks(page, "One", "Two", "Three");
  await expect(cards(page, "Todo")).toHaveText(["One", "Two", "Three"]);

  // Moves are shown at once, but saved one after the other.
  let saves = 0;
  page.on("response", (answer) => {
    if (answer.request().method() === "PATCH" && answer.ok()) saves++;
  });

  // Within a column, to the bottom.
  await drag(page, cards(page, "Todo").first(), cards(page, "Todo").last(), 40);
  await page.mouse.up();
  await expect(cards(page, "Todo")).toHaveText(["Two", "Three", "One"]);
  // Letting go of a card isn't a click on it.
  await page.waitForTimeout(500);
  await expect(page).toHaveURL(`/${linkName}/projects/PLANT`);

  // To an empty column, and then above the Task that's there. The next column
  // is all in view, so the board doesn't scroll sideways meanwhile.
  await drag(
    page,
    cards(page, "Todo").first(),
    column(page, "In Progress"),
    60,
  );
  await expect(cards(page, "In Progress")).toHaveText(["Two"]);
  await page.mouse.up();
  await drag(
    page,
    cards(page, "Todo").last(),
    cards(page, "In Progress").first(),
  );
  await page.mouse.up();
  await expect(cards(page, "In Progress")).toHaveText(["One", "Two"]);
  await expect.poll(() => saves, { timeout: 30_000 }).toBe(3);

  await page.reload();
  await expect(cards(page, "In Progress")).toHaveText(["One", "Two"]);
  await expect(cards(page, "Todo")).toHaveText(["Three"]);

  // By keyboard.
  await cards(page, "Todo").first().focus();
  for (const key of ["Space", "ArrowRight", "ArrowRight", "Space"]) {
    await page.keyboard.press(key);
  }
  await expect(cards(page, "In Review")).toHaveText(["Three"]);
  await expect(
    page.getByRole("status", { name: "Moves on the board" }),
  ).toHaveText("Dropped PLANT-3: In Review, 1 of 1.");
  await expect(cards(page, "In Review").first()).toBeFocused();

  // If saving fails, the Task goes back with a message.
  await page.route("**/tasks/PLANT-*", (route) => route.abort());
  await page.getByRole("button", { name: "Move PLANT-3 to" }).click();
  await page.getByRole("menuitemradio", { name: "Canceled" }).click();
  await expect(page.getByText("Couldn't reach Synz Hub")).toBeVisible();
  await expect(cards(page, "In Review")).toHaveText(["Three"]);
  await expect(cards(page, "Canceled")).toHaveCount(0);

  // Clicking still opens a Task, and the choice of view is remembered.
  await cards(page, "In Progress").first().click();
  await expect(page).toHaveURL(`/${linkName}/PLANT-1`);
  await page.goto(`/${linkName}/projects/PLANT`);
  await page.getByRole("button", { name: "List" }).click();
  await page.reload();
  await expect(page.getByRole("button", { name: "List" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(page.getByRole("group", { name: "Board" })).toHaveCount(0);
});

test(
  "the board stays smooth with 500 Tasks",
  { tag: "@alone" },
  async ({ page }) => {
    const linkName = await newWorkspace(page);
    await createProject(page, linkName, "Planting", "PLANT");
    await addTasks(page, "One");

    // The browser gets 500 Tasks the next time it reads the board.
    await page.route("**/projects/PLANT/tasks", async (route) => {
      if (route.request().method() !== "GET") return route.continue();
      const list = await (await route.fetch()).json();
      const statuses: { id: string }[] = list.statuses;
      list.tasks = Array.from({ length: 500 }, (_, i) => ({
        ...list.tasks[0],
        key: `PLANT-${i + 1}`,
        title: `Task number ${i + 1}`,
        statusId: statuses[i % statuses.length].id,
      }));
      await route.fulfill({ json: list });
    });
    await addTasks(page, "Two");
    await expect(page.getByText("PLANT-500", { exact: true })).toBeAttached();

    await page.evaluate(() => {
      const frames: number[] = [];
      let last = performance.now();
      const next = (now: number) => {
        frames.push(now - last);
        last = now;
        requestAnimationFrame(next);
      };
      requestAnimationFrame(next);
      Object.assign(window, { frames });
    });
    await drag(
      page,
      cards(page, "Todo").first(),
      cards(page, "In Progress").nth(3),
      30,
    );
    await page.mouse.up();
    const frames = await page.evaluate(
      () => (window as unknown as { frames: number[] }).frames,
    );
    const sorted = frames.toSorted((a, b) => a - b);
    const typical = sorted[Math.floor(sorted.length / 2)];
    const worst = sorted.at(-1)!;
    console.log(
      `Dragging with 500 Tasks: ${frames.length} frames, typical ${typical.toFixed(0)} ms, worst ${worst.toFixed(0)} ms`,
    );
    // GitHub's computers are slow, and draw without a graphics card.
    expect(typical).toBeLessThan(50);
    expect(worst).toBeLessThan(500);
  },
);
