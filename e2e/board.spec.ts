import type { Locator, Page } from "@playwright/test";

import {
  createProject,
  expect,
  field,
  newWorkspace,
  settle,
  test,
} from "./fixtures";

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
  await settle(page);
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

test("cards part where a dragged Task would land, and close up behind it", async ({
  page,
}) => {
  const linkName = await newWorkspace(page);
  await createProject(page, linkName, "Planting", "PLANT");
  await addTasks(page, "One", "Two", "Three", "Four");
  const top = async (name: string) =>
    Math.round((await page.getByRole("link", { name }).boundingBox())!.y);
  const [first, second, third, fourth] = [
    await top("One"),
    await top("Two"),
    await top("Three"),
    await top("Four"),
  ];
  const moves = page.getByRole("status", { name: "Moves on the board" });

  // In its own column.
  await drag(page, cards(page, "Todo").first(), cards(page, "Todo").nth(2), 30);
  await expect.poll(() => top("Two")).toBe(first);
  await expect.poll(() => top("Three")).toBe(second);
  await expect.poll(() => top("Four")).toBe(fourth);
  await page.mouse.up();
  await expect(moves).toHaveText("Dropped PLANT-1: Todo, 3 of 4.");
  await expect.poll(() => top("One")).toBe(third);

  // In another one, where the counts follow.
  await drag(page, cards(page, "Todo").last(), column(page, "In Progress"), 60);
  await page.mouse.up();
  await expect.poll(() => top("Four")).toBe(first);
  await drag(
    page,
    cards(page, "Todo").first(),
    cards(page, "In Progress").first(),
  );
  await expect.poll(() => top("Four")).toBe(second);
  await expect.poll(() => top("Three")).toBe(first);
  await expect(column(page, "In Progress")).toHaveAccessibleName(
    "In Progress 2",
  );
  await expect(column(page, "Todo")).toHaveAccessibleName("Todo 2");

  await page.keyboard.press("Escape");
  await expect(moves).toHaveText("Put back PLANT-2: Todo, 1 of 3.");
  await expect.poll(() => top("Two")).toBe(first);
  await expect.poll(() => top("Three")).toBe(second);
  await expect.poll(() => top("Four")).toBe(first);
  await page.mouse.up();
  await expect(cards(page, "Todo")).toHaveText(["Two", "Three", "One"]);
});

/** Notes at every frame where on the board a Task can be seen. */
const watchTask = (page: Page, title: string) =>
  page.evaluate((title) => {
    const seen = new Set<string>();
    Object.assign(window, { seen });
    const board = document.querySelector('[aria-label="Board"]')!;
    const look = () => {
      // Something else is watched now.
      if ((window as unknown as { seen: unknown }).seen !== seen) return;
      const from = board.getBoundingClientRect();
      for (const element of document.querySelectorAll("a, p")) {
        if (element.textContent !== title) continue;
        if (!element.checkVisibility({ opacityProperty: true })) continue;
        const { x, y } = element.getBoundingClientRect();
        seen.add([x - from.x, y - from.y].map(Math.round).join());
      }
      requestAnimationFrame(look);
    };
    look();
  }, title);
/** How many places it was seen in, once nothing moves any more. */
async function placesSeen(page: Page) {
  await settle(page);
  return page.evaluate(
    () => (window as unknown as { seen: Set<string> }).seen.size,
  );
}

test("Tasks glide however they're moved, but not with less motion", async ({
  page,
}) => {
  const linkName = await newWorkspace(page);
  await createProject(page, linkName, "Planting", "PLANT");
  await addTasks(page, "One", "Two", "Three");
  // Nothing is saved, so that each move ends with going back.
  let answer = () => {};
  await page.route("**/tasks/PLANT-*", async (route) => {
    await new Promise<void>((resolve) => (answer = resolve));
    await route.abort();
  });
  const todo = cards(page, "Todo");
  const active = cards(page, "In Progress");

  for (const reducedMotion of ["no-preference", "reduce"] as const) {
    await page.emulateMedia({ reducedMotion });
    /** Whether a Task is seen between its old and its new place. */
    const expectGlide = async (
      title: string,
      action: () => Promise<unknown>,
    ) => {
      await watchTask(page, title);
      await action();
      const places = await placesSeen(page);
      expect
        .soft(places > 2, `${title} glides, ${reducedMotion}: ${places} places`)
        .toBe(reducedMotion === "no-preference");
    };

    await todo.first().focus();
    await page.keyboard.press("Space");
    await expectGlide("One", async () => {
      await page.keyboard.press("ArrowRight");
      await expect(active).toHaveText(["One"]);
    });
    await expect(active.first()).toBeFocused();
    // The others make room, and close up.
    await expectGlide("Two", async () => {
      await page.keyboard.press("ArrowLeft");
      await expect(todo).toHaveText(["One", "Two", "Three"]);
    });
    await page.keyboard.press("Escape");

    await expectGlide("Two", async () => {
      await page.getByRole("button", { name: "Move PLANT-2 to" }).click();
      await page.getByRole("menuitemradio", { name: "In Progress" }).click();
      await expect(active).toHaveText(["Two"]);
    });
    await expectGlide("Two", async () => {
      answer();
      await expect(todo).toHaveText(["One", "Two", "Three"]);
    });

    await drag(page, todo.first(), column(page, "In Progress"), 80);
    await expectGlide("One", async () => {
      await page.mouse.up();
      await expect(page.locator("p", { hasText: /^One$/ })).toHaveCount(0);
      await expect(active).toHaveText(["One"]);
    });
    await expectGlide("One", async () => {
      answer();
      await expect(todo).toHaveText(["One", "Two", "Three"]);
    });

    await drag(page, todo.first(), column(page, "In Progress"), 80);
    await expectGlide("One", async () => {
      await page.keyboard.press("Escape");
      await expect(page.locator("p", { hasText: /^One$/ })).toHaveCount(0);
      await expect(todo).toHaveText(["One", "Two", "Three"]);
    });
    await page.mouse.up();
  }
});

test("a Task that's still gliding can be opened, and grabbed where it is", async ({
  page,
}) => {
  const linkName = await newWorkspace(page);
  await createProject(page, linkName, "Planting", "PLANT");
  await addTasks(page, "One", "Two");
  await page.addStyleTag({ content: ":root { --motion: 20s !important }" });
  const link = page.getByRole("link", { name: "One" });

  /** Has it glide somewhere, and says where it is on its way, a moment later. */
  async function glide(status: string) {
    const start = (await link.boundingBox())!;
    await page.getByRole("button", { name: "Move PLANT-1 to" }).click();
    await page.getByRole("menuitemradio", { name: status }).click();
    await expect
      .poll(async () => Math.abs((await link.boundingBox())!.x - start.x))
      .toBeGreaterThan(100);
    return (await link.boundingBox())!;
  }

  const { x, y } = await glide("Done");
  await page.mouse.move(x + 15, y + 8);
  await page.mouse.down();
  // Meanwhile the card glides on.
  await page.waitForTimeout(500);
  await page.mouse.move(x + 40, y + 20, { steps: 3 });
  const copy = page.locator("p", { hasText: /^One$/ });
  const seen = (await copy.boundingBox())!;
  expect(Math.abs(seen.x - (x + 25))).toBeLessThan(15);
  expect(Math.abs(seen.y - (y + 12))).toBeLessThan(15);
  const goal = (await column(page, "In Review").boundingBox())!;
  await page.mouse.move(goal.x + 40, goal.y + 60, { steps: 5 });
  await page.mouse.up();
  await expect(cards(page, "In Review")).toHaveText(["One"]);

  const later = await glide("Todo");
  await page.mouse.click(later.x + 15, later.y + 8);
  await expect(page).toHaveURL(`/${linkName}/PLANT-1`);
});

test("a Task that's moved stays in sight on a board longer than the screen", async ({
  page,
}) => {
  const linkName = await newWorkspace(page);
  await createProject(page, linkName, "Planting", "PLANT");
  const names = ["One", "Two", "Three", "Four", "Five", "Six", "Seven"];
  await addTasks(page, ...names);
  await page.setViewportSize({ width: 1280, height: 400 });
  const scrolled = () => page.evaluate(() => scrollY);

  // By keyboard.
  await cards(page, "Todo").first().focus();
  await page.keyboard.press("Space");
  for (let i = 1; i < names.length; i++) await page.keyboard.press("ArrowDown");
  await expect(cards(page, "Todo").last()).toHaveText("One");
  await expect(cards(page, "Todo").last()).toBeInViewport({ ratio: 1 });
  await page.keyboard.press("Escape");
  await expect(cards(page, "Todo").first()).toBeInViewport({ ratio: 1 });

  // At the bottom of the screen, the page scrolls while a Task is dragged.
  await page.evaluate(() => scrollTo(0, 0));
  await drag(page, cards(page, "Todo").first(), cards(page, "Todo").nth(1));
  const { x } = (await cards(page, "Todo").last().boundingBox())!;
  await page.mouse.move(x + 20, 395, { steps: 5 });
  await expect.poll(scrolled).toBeGreaterThan(100);
  await page.mouse.move(x + 20, 200, { steps: 5 });
  await page.mouse.up();
  await settle(page);
  const card = page
    .getByRole("listitem")
    .filter({ has: page.getByRole("link", { name: "One" }) });
  const { y, height } = (await card.boundingBox())!;
  expect(Math.abs(y + height / 2 - 200)).toBeLessThan(height);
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
