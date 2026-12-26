import type { Locator, Page } from "@playwright/test";

import {
  choose,
  createProject,
  expect,
  field,
  newWorkspace,
  setMotion,
  settle,
  slowDown,
  test,
} from "./fixtures";

type Box = { x: number; y: number; width: number; height: number };

const TITLE = "Dig the beds";
/** Too slow to see it move. */
const STILL = "60s";

/** What grows into a Task's page, or shrinks from it. */
const growing = (page: Page) =>
  page.locator('[data-slot="shapes"] [data-slot="growing-card"]');
const growingTitle = (page: Page) =>
  page.locator('[data-slot="shapes"] [data-slot="growing-title"]');
const shapes = (page: Page) =>
  page.locator('[data-slot="shapes"]').filter({ visible: true });
const title = (page: Page) =>
  page.getByRole("heading", { name: TITLE, level: 1 });
const taskLink = (page: Page) =>
  page
    .locator("#page")
    .getByRole("link", { name: TITLE })
    .filter({ visible: true });
/** The card or row of the Task. */
const card = (page: Page) =>
  page
    .getByRole("listitem")
    .filter({ has: page.getByRole("link", { name: TITLE }) })
    .filter({ visible: true });
const pageCard = (page: Page) =>
  page.locator('[data-slot="card"]').filter({ has: title(page) });
const sidebar = (page: Page, name: string) =>
  page.getByRole("navigation").getByRole("link", { name, exact: true });

/** Where something is drawn, without waiting until it's still. */
const boxOf = (item: Locator): Promise<Box> =>
  item.evaluate((item) => {
    const { x, y, width, height } = item.getBoundingClientRect();
    return { x, y, width, height };
  });

function expectSame(actual: Box, wanted: Box, by = 2) {
  for (const side of ["x", "y", "width", "height"] as const) {
    expect(Math.abs(actual[side] - wanted[side]), side).toBeLessThanOrEqual(by);
  }
}

/** A Project with a Task for the viewer below others, as someone finds it. */
async function withTask(page: Page, others = 0) {
  const linkName = await newWorkspace(page);
  await createProject(page, linkName, "Planting", "PLANT");
  const api = `/api/workspaces/${linkName}`;
  const titles = Array.from({ length: others }, (_, i) => `Water row ${i + 1}`);
  titles.splice(others / 2, 0, TITLE);
  const { members } = await (
    await page.request.get(`${api}/projects/PLANT/tasks`)
  ).json();
  for (const title of titles) {
    const created = await page.request.post(`${api}/projects/PLANT/tasks`, {
      data: { title },
    });
    if (title !== TITLE) continue;
    const { key } = await created.json();
    await page.request.patch(`${api}/tasks/${key}`, {
      data: { assigneeId: members[0].userId },
    });
  }
  await page.goto(`/${linkName}/projects/PLANT`);
  await expect(taskLink(page)).toBeVisible();
  // The shapes of a Task's page are loaded ahead.
  await page.waitForLoadState("networkidle");
  return linkName;
}

const places: [string, (page: Page) => Promise<void>][] = [
  ["the board", async () => {}],
  ["the list", (page) => page.getByRole("button", { name: "List" }).click()],
  ["My Tasks", (page) => sidebar(page, "My Tasks").click()],
  ["Home", (page) => sidebar(page, "Home").click()],
];
for (const [place, goThere] of places) {
  test(`a Task grows into its page from ${place}`, async ({ page }) => {
    await withTask(page);
    await goThere(page);
    await expect(taskLink(page)).toBeVisible();
    await expect(shapes(page)).toHaveCount(0);
    await settle(page);
    await slowDown(page, 1000);

    // It starts as the card, wherever that is.
    await setMotion(page, STILL);
    const start = await boxOf(card(page));
    await taskLink(page).click();
    await expect(growing(page)).toBeVisible();
    expectSame(await boxOf(growing(page)), start);
    await expect(title(page)).toBeVisible();

    // It ends as the page, with its title as the heading.
    await page.goBack();
    await expect(taskLink(page)).toBeVisible();
    await setMotion(page, "50ms");
    await taskLink(page).click();
    await expect(growingTitle(page)).toHaveText(TITLE);
    await page.waitForTimeout(300);
    const [end, endOfTitle] = [
      await boxOf(growing(page)),
      await boxOf(growingTitle(page)),
    ];
    await expect(title(page)).toBeVisible();
    const { x, y, width } = await boxOf(pageCard(page));
    expectSame({ ...end, height: 0 }, { x, y, width, height: 0 });
    // As wide too, or its lines would break in another way.
    expectSame(endOfTitle, await boxOf(title(page)));
  });
}

/** Scrolls the page until its Task is in the middle of the others. */
async function scrollDown(page: Page) {
  await page.evaluate(() => scrollTo(0, 600));
  await expect(taskLink(page)).toBeInViewport();
  return page.evaluate(() => scrollY);
}

/** The Project's name on a Task's page. */
const back = (page: Page) =>
  page.locator("#page").getByRole("link", { name: "Planting", exact: true });

for (const view of ["Board", "List"]) {
  test(`a Task's page shrinks into its card again: ${view}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1000, height: 500 });
    await withTask(page, 24);
    await page.getByRole("button", { name: view, exact: true }).click();
    const scrolled = await scrollDown(page);
    await settle(page);
    await slowDown(page, 1000);
    // A board can be scrolled sideways too. No further than all of the card is
    // in sight, or pressing it would scroll again.
    await card(page).evaluate((card) => {
      const board = card.closest(".overflow-x-auto");
      if (board) board.scrollLeft = 20;
    });
    const start = await boxOf(card(page));

    // From the page as it is, to where the card was.
    await taskLink(page).click();
    await expect(title(page)).toBeVisible();
    await setMotion(page, STILL);
    const large = await boxOf(pageCard(page));
    await back(page).click();
    await expect(growing(page)).toBeVisible();
    expectSame(await boxOf(growing(page)), large);
    await expect(taskLink(page)).toBeVisible();
    expect(await page.evaluate(() => scrollY)).toBe(scrolled);
    expectSame(await boxOf(card(page)), start);

    await setMotion(page, "50ms");
    await taskLink(page).click();
    await expect(title(page)).toBeVisible();
    await back(page).click();
    await expect(growing(page)).toBeVisible();
    await page.waitForTimeout(300);
    expectSame(await boxOf(growing(page)), start);
    await expect(growingTitle(page)).toHaveText(TITLE);
    await expect(taskLink(page)).toBeVisible();
    expectSame(await boxOf(card(page)), start);
  });
}

test("a page shrinks into its card among filtered Tasks, if it's still there", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1000, height: 500 });
  await withTask(page, 24);
  // Those of nobody go, so the Task is first.
  await page.getByRole("button", { name: "Assignee" }).click();
  await page.getByRole("menuitemcheckbox", { name: "Dana Test" }).click();
  await page.keyboard.press("Escape");
  await field(page, "Sort by").selectOption("Due Date");
  await expect(page.getByText("1 of 25 Tasks fit")).toBeVisible();
  await settle(page);
  await slowDown(page, 1000);
  const start = await boxOf(card(page));

  await taskLink(page).click();
  await expect(title(page)).toBeVisible();
  await setMotion(page, "50ms");
  await back(page).click();
  await expect(growing(page)).toBeVisible();
  await page.waitForTimeout(300);
  expectSame(await boxOf(growing(page)), start);
  await expect(taskLink(page)).toBeVisible();
  expectSame(await boxOf(card(page)), start);

  // Someone else's now, so it's no longer among them.
  await taskLink(page).click();
  await expect(title(page)).toBeVisible();
  await choose(page, "Assignee", "Nobody");
  await back(page).click();
  await expect(shapes(page)).toBeVisible();
  await expect(growing(page)).toHaveCount(0);
  await expect(page.getByText("0 of 25 Tasks fit")).toBeVisible();
});

/** Ends everything that moves, and leaves it where it was going. */
const finish = (page: Page) =>
  page.evaluate(() => {
    for (const animation of document.getAnimations()) {
      const { endTime } = animation.effect!.getComputedTiming();
      if (endTime !== Infinity) animation.finish();
    }
  });

for (const [view, minutes] of [
  ["Board", 0],
  // By then the browser has forgotten the Tasks that it had.
  ["Board", 6],
  ["List", 0],
] as const) {
  test(`a page shrinks into its card where that is now: ${view}, after ${minutes} minutes`, async ({
    page,
  }) => {
    if (minutes) await page.clock.install();
    // So narrow that the board can be scrolled sideways.
    await page.setViewportSize({ width: 800, height: 500 });
    await withTask(page, 24);
    await page.getByRole("button", { name: view, exact: true }).click();
    const scrolled = await scrollDown(page);
    await settle(page);
    const board = page.getByRole("group", { name: "Board" });
    if (view === "Board") await board.evaluate((it) => (it.scrollLeft = 30));
    await slowDown(page, 1000);
    const start = await boxOf(card(page));

    await taskLink(page).click();
    await expect(title(page)).toBeVisible();
    const saved = page.waitForResponse(
      (response) => response.request().method() === "PATCH",
    );
    await choose(page, "Status", "Done");
    // Or the clock would run out for the change on its way.
    expect((await saved).ok()).toBe(true);
    if (minutes) await page.clock.fastForward(minutes * 60_000);
    await setMotion(page, "50ms");
    await back(page).click();
    await expect(growing(page)).toBeVisible();
    await setMotion(page, STILL);
    // It shrinks to where the card was, which goes on from there.
    const done = page.getByRole("region", { name: /^Done / });
    await expect(done.getByRole("link", { name: TITLE })).toBeVisible();
    expectSame(await boxOf(card(page)), start, 20);
    await finish(page);
    expect(await page.evaluate(() => scrollY)).toBe(scrolled);
    if (view === "Board") {
      expect(await board.evaluate(({ scrollLeft }) => scrollLeft)).toBe(30);
    }
    const [column, end] = [await boxOf(done), await boxOf(card(page))];
    expect(end.x).toBeGreaterThanOrEqual(column.x);
    expect(end.y).toBeGreaterThanOrEqual(column.y);
  });
}

test("a page also shrinks into its card if the sort has it elsewhere", async ({
  page,
}) => {
  const linkName = await withTask(page, 4);
  await page.goto(`/${linkName}/projects/PLANT?sort=priority`);
  const cards = page
    .getByRole("region", { name: /^Todo / })
    .getByRole("listitem");
  await expect(cards.nth(2)).toContainText(TITLE);
  await settle(page);
  const start = await boxOf(card(page));
  await slowDown(page, 1000);
  await taskLink(page).click();
  await expect(title(page)).toBeVisible();
  await choose(page, "Priority", "Urgent");
  await setMotion(page, "50ms");
  await back(page).click();
  await expect(growing(page)).toBeVisible();
  await setMotion(page, STILL);
  await expect(taskLink(page)).toBeVisible();
  expect(Math.abs((await boxOf(card(page))).y - start.y)).toBeLessThan(20);
  await finish(page);
  await expect(cards.first()).toContainText(TITLE);
  expect((await boxOf(card(page))).y).toBeLessThan(start.y - 40);
});

test("a page doesn't shrink into a card that isn't there", async ({ page }) => {
  const linkName = await withTask(page);
  await slowDown(page, 700);
  const goBack = async () => {
    await expect(title(page)).toBeVisible();
    await back(page).click();
    await expect(shapes(page)).toBeVisible();
    await expect(growing(page)).toHaveCount(0);
    await expect(taskLink(page)).toBeVisible();
  };

  // From My Tasks, the card on the board wasn't seen.
  await sidebar(page, "My Tasks").click();
  await expect(
    page.getByRole("heading", { name: "My Tasks", level: 1 }),
  ).toBeVisible();
  await taskLink(page).click();
  await goBack();
  // Going elsewhere forgets the card.
  await taskLink(page).click();
  await expect(growing(page)).toBeVisible();
  await sidebar(page, "Members").click();
  await expect(page.getByRole("heading", { name: "Members" })).toBeVisible();
  await page.goto(`/${linkName}/PLANT-1`);
  await goBack();
});

test("nothing has to wait while a Task grows", async ({ page }) => {
  const linkName = await withTask(page);
  await setMotion(page, STILL);

  await taskLink(page).click();
  await page.getByRole("button", { name: "Edit title" }).click();
  await field(page, "Title").fill("Dig deeper");
  await expect(field(page, "Title")).toHaveValue("Dig deeper");
  await back(page).click();
  await field(page, "New Task").fill("Order seeds");
  await expect(field(page, "New Task")).toHaveValue("Order seeds");

  // Before the page is there, someone goes to another, and to the next.
  await slowDown(page, 700);
  await taskLink(page).click();
  await expect(growing(page)).toBeVisible();
  const box = await boxOf(growing(page));
  await sidebar(page, "Members").click();
  await expect(growing(page)).toHaveCount(0);
  // It fades away as large as it had become, and goes on growing a little
  // meanwhile. The last to leave is the first.
  const leaving = page
    .locator('[data-slot="leaving-shapes"] [data-slot="growing-card"]')
    .first();
  expectSame(await boxOf(leaving), box, 20);
  await sidebar(page, "Planting").click();
  await expect(growing(page)).toHaveCount(0);
  await expect(taskLink(page)).toBeVisible();
  await expect(page).toHaveURL(`/${linkName}/projects/PLANT`);
});

test("opening a Task in other ways works as before", async ({
  page,
  context,
}) => {
  const linkName = await withTask(page);
  // In a new tab, which leaves this page as it is.
  const opened = context.waitForEvent("page");
  await taskLink(page).click({ modifiers: ["ControlOrMeta"] });
  const tab = await opened;
  await expect(title(tab)).toBeVisible();
  await tab.close();
  await expect(taskLink(page)).toBeVisible();

  // From search, the card isn't what was pressed.
  await slowDown(page, 700);
  await page.getByRole("button", { name: "Search" }).click();
  await field(page, "Search").fill("Dig");
  await page.getByRole("option", { name: TITLE }).click();
  await expect(shapes(page)).toBeVisible();
  await expect(growingTitle(page)).toHaveCount(0);
  await expect(title(page)).toBeVisible();

  // By keyboard.
  await back(page).click();
  await taskLink(page).focus();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(`/${linkName}/PLANT-1`);
  await expect(title(page)).toBeVisible();
});

test("a board loads what Tasks share ahead, but no Task", async ({ page }) => {
  const ahead: string[] = [];
  page.on("request", (request) => {
    const { pathname, searchParams } = new URL(request.url());
    if (searchParams.has("_rsc")) ahead.push(pathname);
  });
  await withTask(page, 6);
  expect(ahead.filter((path) => /\/PLANT-\d+$/.test(path))).toEqual([]);
});

test("with less motion, a Task opens and closes at once", async ({ page }) => {
  await page.setViewportSize({ width: 1000, height: 500 });
  await withTask(page, 24);
  await page.emulateMedia({ reducedMotion: "reduce" });
  const scrolled = await scrollDown(page);
  await slowDown(page, 700);
  const moving = () =>
    page.evaluate(
      () =>
        document
          .getAnimations()
          .filter(({ effect }) => Number(effect!.getComputedTiming().endTime))
          .length,
    );

  await taskLink(page).click();
  await expect(growingTitle(page)).toHaveText(TITLE);
  expect(await moving()).toBe(0);
  await expect(title(page)).toBeVisible();
  await back(page).click();
  await expect(shapes(page)).toBeVisible();
  await expect(growing(page)).toHaveCount(0);
  expect(await moving()).toBe(0);
  await expect(taskLink(page)).toBeVisible();
  expect(await page.evaluate(() => scrollY)).toBe(scrolled);
});

test("the page of all components shows a card that grows and shrinks", async ({
  page,
}) => {
  await newWorkspace(page);
  await page.goto("/docs/components");
  await page.waitForLoadState("networkidle");
  const surface = page.locator('[data-slot="growing-card"]');
  await page.getByRole("button", { name: "Open the card" }).focus();
  const start = await boxOf(page.locator('[data-slot="example-card"]'));

  await setMotion(page, STILL);
  await page.keyboard.press("Enter");
  expectSame(await boxOf(surface), start);
  await finish(page);
  const large = await boxOf(surface);
  expect(large.width).toBeGreaterThan(start.width);

  await page.keyboard.press("Enter");
  expectSame(await boxOf(surface), large);
  await finish(page);
  await expect(surface).toHaveCount(0);
  expectSame(await boxOf(page.locator('[data-slot="example-card"]')), start);
});
