import type { Locator, Page } from "@playwright/test";

import {
  choose,
  createProject,
  expect,
  field,
  newWorkspace,
  settle,
  test,
} from "./fixtures";

const PHONE = { width: 375, height: 812 };

async function addTasks(page: Page, ...titles: string[]) {
  for (const title of titles) {
    await field(page, "New Task").fill(title);
    await page.getByRole("button", { name: "Add Task" }).click();
    await expect(field(page, "New Task")).toHaveValue("");
  }
}

/** Makes everything so slow that nothing can finish during the test. */
const slowDown = (page: Page) =>
  page.addStyleTag({ content: ":root { --motion: 60s !important }" });

/** Presses the middle of something, whether or not it has appeared. */
async function pressAt(page: Page, item: Locator) {
  await item.waitFor({ state: "attached" });
  const { x, y, width, height } = (await item.boundingBox())!;
  await page.mouse.click(x + width / 2, y + height / 2);
}

/** Checks that all of it is on the screen. */
async function expectOnScreen(popup: Locator) {
  await expect(popup).toBeVisible();
  const { x, y, width, height } = (await popup.boundingBox())!;
  const screen = popup.page().viewportSize()!;
  expect(Math.min(x, y)).toBeGreaterThanOrEqual(0);
  expect(x + width).toBeLessThanOrEqual(screen.width);
  expect(y + height).toBeLessThanOrEqual(screen.height);
}

test("menus and search work before they have finished opening", async ({
  page,
}) => {
  const linkName = await newWorkspace(page);
  await createProject(page, linkName, "Planting", "PLANT");
  await addTasks(page, "Dig the beds");
  await slowDown(page);

  const filter = page.getByRole("button", { name: "Priority" });
  const item = (name: string) =>
    page.getByRole("menuitemcheckbox", { name, exact: true });
  await filter.click();
  await pressAt(page, item("High"));
  await expect(item("High")).toHaveAttribute("aria-checked", "true");
  await pressAt(page, item("High"));
  await page.keyboard.press("Escape");
  await expect(filter).toBeFocused();
  // Again, while it still closes.
  await page.keyboard.press("Enter");
  await expect(filter).toHaveAttribute("aria-expanded", "true");
  await page.mouse.click(1000, 700);
  await expect(filter).toHaveAttribute("aria-expanded", "false");
  await expect(filter).toBeFocused();
  // What's closing isn't in the way.
  await filter.click();
  await expect(filter).toHaveAttribute("aria-expanded", "true");
  await page.keyboard.press("Escape");

  // With the keys, the focus goes back to what had it.
  const search = page.getByRole("button", { name: "Search" });
  const add = page.getByRole("button", { name: "Add Task" });
  await add.focus();
  await page.keyboard.press("ControlOrMeta+k");
  await expect(field(page, "Search")).toBeFocused();
  await page.keyboard.type("dig");
  await expect(page.getByRole("listbox").getByRole("option")).toHaveCount(1);
  await page.keyboard.press("Escape");
  await expect(add).toBeFocused();
  await search.click();
  await expect(field(page, "Search")).toBeFocused();
  await page.mouse.click(1000, 700);
  await expect(search).toBeFocused();
  await search.click();
  await field(page, "Search").fill("dig");
  await pressAt(page, page.getByRole("listbox").getByRole("option").first());
  await expect(page).toHaveURL(`/${linkName}/PLANT-1`);
});

test("the Tasks of a board share a menu that moves them", async ({ page }) => {
  const linkName = await newWorkspace(page);
  await createProject(page, linkName, "Planting", "PLANT");
  await addTasks(page, "One", "Two");
  const cards = (status: string) =>
    page
      .getByRole("region", { name: new RegExp(`^${status} `) })
      .getByRole("listitem")
      .getByRole("link");
  const button = (key: string) =>
    page.getByRole("button", { name: `Move ${key} to` });
  const item = (name: string) => page.getByRole("menuitemradio", { name });

  await expect(page.getByRole("menu")).toHaveCount(0);
  await button("PLANT-1").click();
  await expect(item("Todo")).toHaveAttribute("aria-checked", "true");
  await expect(item("Done").locator("svg")).toHaveCount(1);
  await item("Done").click();
  await expect(cards("Done")).toHaveText(["One"]);
  await expect(button("PLANT-1")).toBeFocused();
  await expect(page.getByRole("menu")).toHaveCount(0);
  await expect(button("PLANT-1")).toBeFocused();

  // By keyboard, and for another Task.
  await button("PLANT-2").focus();
  await page.keyboard.press("Enter");
  await expect(item("Todo")).toBeFocused();
  await page.keyboard.type("Done");
  await page.keyboard.press("Enter");
  await expect(cards("Done")).toHaveText(["One", "Two"]);
  await expect(button("PLANT-2")).toBeFocused();
  await expect(page.getByRole("menu")).toHaveCount(0);

  // Pressing the button and moving the mouse doesn't drag the card.
  await settle(page);
  const { x, y } = (await button("PLANT-1").boundingBox())!;
  await page.mouse.move(x + 5, y + 5);
  await page.mouse.down();
  await page.mouse.move(x - 40, y + 60, { steps: 8 });
  await expect(
    page.getByRole("status", { name: "Moves on the board" }),
  ).toHaveText("");
  await page.mouse.up();
  await page.keyboard.press("Escape");
  // Until it's closed it's still at the other Task, off a phone's screen.
  await expect(page.getByRole("menu")).toHaveCount(0);

  // At the edge of a phone too.
  await page.setViewportSize(PHONE);
  await button("PLANT-2").click();
  await expectOnScreen(page.getByRole("menu"));
  await item("Todo").click();
  await expect(cards("Todo")).toHaveText(["Two"]);
});

test("a menu at the bottom of the screen stays on it", async ({ page }) => {
  const linkName = await newWorkspace(page);
  await createProject(page, linkName, "Planting", "PLANT");
  await addTasks(page, "Dig the beds");
  await page.goto(`/${linkName}/PLANT-1`);
  await page.setViewportSize({ width: 375, height: 420 });
  const priority = field(page, "Priority");
  await priority.evaluate((button) => button.scrollIntoView({ block: "end" }));
  await priority.click();
  await expectOnScreen(page.getByRole("menu"));
  await page.getByRole("menuitemradio", { name: "Urgent" }).click();
  await expect(priority).toHaveText("Urgent");
  await choose(page, "Status", "In Review");
  await expect(field(page, "Status")).toHaveText("In Review");
});

test("search never has a gap while its results change", async ({ page }) => {
  const linkName = await newWorkspace(page);
  await createProject(page, linkName, "Planting", "PLANT");
  await addTasks(page, "Dig bed", "Dig pond", "Dig path", "Dig pit", "Weed");
  await page.getByRole("button", { name: "Search" }).click();
  const options = page.getByRole("listbox").getByRole("option");
  await field(page, "Search").fill("dig");
  await expect(options).toHaveCount(4);

  const surface = page.locator('[data-slot="growing-surface"]');
  const lowest = () =>
    surface.evaluate(async (surface) => {
      let gap = 0;
      const heights = new Set<number>();
      const end = performance.now() + 1500;
      while (performance.now() < end) {
        await new Promise(requestAnimationFrame);
        const { top, bottom } = surface.getBoundingClientRect();
        const parts = surface.parentElement!.querySelectorAll(
          "[role=option], input, p:not([role])",
        );
        const last = Math.max(
          ...[...parts].map((part) => part.getBoundingClientRect().bottom),
        );
        gap = Math.max(gap, bottom - last);
        heights.add(Math.round(bottom - top));
      }
      return { gap, heights: heights.size };
    });
  for (const [text, count] of [
    ["weed", 1],
    ["dig", 4],
    ["nothing", 0],
    ["dig", 4],
    ["", 0],
  ] as const) {
    const seen = lowest();
    await field(page, "Search").fill(text);
    await expect(options).toHaveCount(count);
    const { gap, heights } = await seen;
    // The space around what's in it.
    expect(gap, `to "${text}"`).toBeLessThan(12);
    expect(heights, `to "${text}"`).toBeGreaterThan(3);
  }
});

test.describe("on a phone", () => {
  test.use({ viewport: PHONE });

  test("the sidebar's menu closes after choosing a page", async ({ page }) => {
    const linkName = await newWorkspace(page);
    const button = page.getByRole("button", { name: "Menu" });
    const menu = page.getByRole("dialog", { name: "Menu" });
    const link = (name: string) => page.getByRole("link", { name });

    await expect(link("Members")).toHaveCount(0);
    await button.click();
    await expect(button).toHaveAttribute("aria-expanded", "true");
    await expectOnScreen(menu);
    await link("Members").click();
    await expect(page).toHaveURL(`/${linkName}/members`);
    await expect(menu).toHaveCount(0);

    await button.click();
    await page.keyboard.press("Escape");
    await expect(button).toBeFocused();
    await expect(menu).toHaveCount(0);
    await button.click();
    // A menu in it has its own way to close.
    await menu.getByRole("button", { name: /^Light or dark/ }).click();
    await page.getByRole("menuitemradio", { name: "Dark" }).click();
    await expect(page.getByRole("menu")).toHaveCount(0);
    await expect(menu).toBeVisible();
    await page.mouse.click(20, 700);
    await expect(menu).toHaveCount(0);
  });
});
