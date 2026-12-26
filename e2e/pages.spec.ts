import type { Locator, Page } from "@playwright/test";

import {
  createProject,
  createWorkspace,
  expect,
  field,
  newLinkName,
  newWorkspace,
  setMotion,
  settle,
  slowDown,
  test,
} from "./fixtures";

const link = (page: Page, name: string) =>
  page.getByRole("navigation").getByRole("link", { name, exact: true });
const heading = (page: Page, name: string) =>
  page.getByRole("heading", { name, exact: true, level: 1 });
const shapes = (page: Page) =>
  page.locator('[data-slot="shapes"]').filter({ visible: true });

/** Where a page's first card or panel begins. */
const firstCard = (page: Locator) =>
  page
    .locator('[data-slot="card"], .rounded-xl')
    .filter({ visible: true })
    .first()
    .evaluate((card) => card.getBoundingClientRect().top);

async function withTasks(page: Page) {
  const linkName = await newWorkspace(page);
  await createProject(page, linkName, "Planting", "PLANT");
  await field(page, "New Task").fill("Dig the beds");
  await page.getByRole("button", { name: "Add Task" }).click();
  await expect(page.getByRole("link", { name: "Dig the beds" })).toBeVisible();
  // As someone finds it later: with everything loaded ahead that will be.
  await page.goto(`/${linkName}/projects/PLANT`);
  await expect(heading(page, "Planting")).toBeVisible();
  await page.waitForLoadState("networkidle");
  return linkName;
}

test("a page that has to load shows shapes like itself, and says so once", async ({
  page,
}) => {
  await withTasks(page);
  await slowDown(page, 700);
  // Everything that a screen reader would say.
  await page.evaluate(() => {
    const live = "[role=status], [aria-live]";
    const said: string[] = [];
    Object.assign(window, { said });
    new MutationObserver((changes) => {
      const regions = new Set(
        changes.flatMap(({ target, addedNodes }) => [
          (target instanceof Element ? target : target.parentElement)?.closest(
            live,
          ),
          ...[...addedNodes].map(
            (node) => node instanceof Element && node.querySelector(live),
          ),
        ]),
      );
      for (const region of regions) {
        if (region && region.textContent) said.push(region.textContent);
      }
    }).observe(document, {
      childList: true,
      subtree: true,
      characterData: true,
    });
  });
  const said = () =>
    page.evaluate(() =>
      (window as unknown as { said: string[] }).said.splice(0),
    );

  const pages: [Locator, string][] = [
    [page.getByRole("link", { name: "Dig the beds" }), "Dig the beds"],
    [link(page, "Home"), "Home"],
    [link(page, "Planting"), "Planting"],
    [link(page, "Inbox"), "Inbox"],
    [link(page, "My Tasks"), "My Tasks"],
    [link(page, "Members"), "Members"],
    [link(page, "Trash"), "Trash"],
    [link(page, "New Project"), "New Project"],
    [link(page, "Settings"), "Workspace settings"],
  ];
  for (const [opens, name] of pages) {
    await opens.click();
    await expect(shapes(page), name).toBeVisible();
    await expect(heading(page, name)).toHaveCount(0);
    const before = await firstCard(shapes(page));
    await expect(heading(page, name)).toBeVisible();
    await expect(shapes(page)).toHaveCount(0);
    // Home's cards rise in.
    await settle(page);
    const after = await firstCard(
      page.locator('[data-slot="page"]').filter({ visible: true }),
    );
    expect(Math.abs(after - before), name).toBeLessThan(5);
    expect(await said(), name).toEqual(["Loading…"]);
  }
});

test("pages outside a Workspace show shapes too", async ({ page }) => {
  await page.goto("/sign-in");
  await page.waitForLoadState("networkidle");
  await slowDown(page, 700);
  const open = async (link: string, name: string) => {
    await page.getByRole("link", { name: link, exact: true }).click();
    await expect(shapes(page), name).toBeVisible();
    await expect(page.locator('[data-slot="loading-status"]')).toHaveText(
      "Loading…",
    );
    const before = await firstCard(shapes(page));
    await expect(heading(page, name)).toBeVisible();
    await expect(shapes(page)).toHaveCount(0);
    return Math.abs((await firstCard(page.locator("main"))) - before);
  };
  // The card is in the middle, so its height matters too.
  expect(await open("Sign up", "Sign up")).toBeLessThan(40);
  await page.unrouteAll();

  await newWorkspace(page);
  await page.goto("/new-workspace");
  await createWorkspace(page, "Orchard", newLinkName());
  await page.goto("/account");
  await page.waitForLoadState("networkidle");
  await slowDown(page, 700);
  expect(await open("Your Workspaces", "Your Workspaces")).toBeLessThan(5);
});

test("the shapes of a Project are those of the view it opens in", async ({
  page,
}) => {
  const linkName = await withTasks(page);
  await slowDown(page, 700);
  const list = page.locator('[data-slot="list-shapes"]');
  const board = page.locator('[data-slot="board-shapes"]');

  await link(page, "Home").click();
  await expect(heading(page, "Home")).toBeVisible();
  await link(page, "Planting").click();
  await expect(board.filter({ visible: true })).toHaveCount(1);
  await expect(list.filter({ visible: true })).toHaveCount(0);

  await page.getByRole("button", { name: "List" }).click();
  await link(page, "Home").click();
  await expect(heading(page, "Home")).toBeVisible();
  await link(page, "Planting").click();
  await expect(list.filter({ visible: true })).toHaveCount(1);
  await expect(board.filter({ visible: true })).toHaveCount(0);

  // Also when the page is loaded anew, before React has started.
  await page.route("**/*.js", (route) => route.abort());
  await page.goto(`/${linkName}/projects/PLANT`, { waitUntil: "commit" });
  await expect(page.locator("html")).toHaveAttribute("data-view", "list");
});

test("a page can be used as soon as it's there", async ({ page }) => {
  await withTasks(page);
  await link(page, "Home").click();
  await expect(heading(page, "Home")).toBeVisible();
  await setMotion(page, "20s");

  await link(page, "Planting").click();
  const box = await field(page, "New Task").boundingBox();
  await page.mouse.click(box!.x + 9, box!.y + 9);
  await page.keyboard.type("Order seeds");
  await expect(field(page, "New Task")).toHaveValue("Order seeds");
  await page.getByRole("button", { name: "List" }).click();
  await expect(page.getByRole("button", { name: "List" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  // All that before the page has faded in, and the next one doesn't wait.
  const opacity = () =>
    page
      .locator('[data-slot="page"]')
      .filter({ visible: true })
      .evaluate((page) => Number(getComputedStyle(page).opacity));
  expect(await opacity()).toBeLessThan(1);
  await link(page, "Members").click();
  await expect(heading(page, "Members")).toBeVisible();
  expect(await opacity()).toBeLessThan(1);
});

test("open another page before the last one has loaded", async ({ page }) => {
  const linkName = await withTasks(page);
  await slowDown(page, 1500);
  await link(page, "Members").click();
  await expect(shapes(page)).toBeVisible();
  await link(page, "Inbox").click();
  await expect(heading(page, "Inbox")).toBeVisible();
  await expect(page).toHaveURL(`/${linkName}/inbox`);
  await expect(shapes(page)).toHaveCount(0);

  // And back to where they were.
  await link(page, "Trash").click();
  await expect(shapes(page)).toBeVisible();
  await page.goBack();
  await expect(heading(page, "Inbox")).toBeVisible();
  await expect(shapes(page)).toHaveCount(0);
  await expect(page).toHaveURL(`/${linkName}/inbox`);
});

test("another page leaves the sidebar, the focus and the skip link alone", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 300 });
  await withTasks(page);
  await slowDown(page, 500);
  const sidebar = page
    .getByRole("navigation", { name: "Settings" })
    .locator("xpath=ancestor::*[contains(@class, 'overflow-y-auto')]");
  await sidebar.evaluate((sidebar) => sidebar.scrollTo(0, 120));
  const scrolled = await sidebar.evaluate(({ scrollTop }) => scrollTop);
  expect(scrolled).toBeGreaterThan(0);

  await link(page, "Members").click();
  await expect(heading(page, "Members")).toBeVisible();
  expect(await sidebar.evaluate(({ scrollTop }) => scrollTop)).toBe(scrolled);
  await expect(link(page, "Members")).toBeFocused();

  await page.getByRole("link", { name: "Skip to the page" }).focus();
  await page.keyboard.press("Enter");
  await expect(page.locator("#page")).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(page.locator("#page").locator(":focus")).toHaveCount(1);
});

test("a page that's ready shows no shapes", async ({ page }) => {
  await withTasks(page);
  await link(page, "Members").click();
  await expect(heading(page, "Members")).toBeVisible();
  await page.evaluate(() => {
    Object.assign(window, { shapes: 0 });
    const look = () => {
      const shapes = document.querySelector('[data-slot="shapes"]');
      if (shapes?.checkVisibility()) {
        (window as unknown as { shapes: number }).shapes++;
      }
      requestAnimationFrame(look);
    };
    look();
  });
  const seen = () =>
    page.evaluate(() => (window as unknown as { shapes: number }).shapes);
  // The browser's own button brings back a page that was kept.
  await page.goBack();
  await expect(heading(page, "Planting")).toBeVisible();
  expect(await seen()).toBe(0);
  // One that has to load does show them.
  await link(page, "Trash").click();
  await expect(heading(page, "Trash")).toBeVisible();
  expect(await seen()).toBeGreaterThan(0);
});
