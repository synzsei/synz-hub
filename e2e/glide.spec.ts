import type { Locator, Page } from "@playwright/test";

import { seedPassword } from "../src/server/db/seed";
import {
  choose,
  chosen,
  createProject,
  expect,
  expectBehind,
  field,
  newWorkspace,
  pointed,
  signIn,
  test,
} from "./fixtures";

async function addTasks(page: Page, ...titles: string[]) {
  for (const title of titles) {
    await field(page, "New Task").fill(title);
    await page.getByRole("button", { name: "Add Task" }).click();
    await expect(field(page, "New Task")).toHaveValue("");
  }
}

/** Waits until the only background in a group is behind this. */
async function expectOnlyBehind(group: Locator, item: Locator) {
  await expectBehind(group.locator('[data-slot^="glide-"]'), item);
}

/** Holds an arrow key down, while the background has to be where the keys are. */
async function holdArrowDown(group: Locator, active: string) {
  const { keyboard } = group.page();
  await keyboard.down("ArrowDown");
  for (let i = 0; i < 8; i++) {
    await keyboard.down("ArrowDown");
    const [actual, wanted] = await group.evaluate(async (group, active) => {
      await new Promise(requestAnimationFrame);
      return ['[data-slot="glide-pointed"]', active].map(
        (part) => group.querySelector(part)?.getBoundingClientRect().y,
      );
    }, active);
    expect(actual).toBeCloseTo(wanted!);
  }
  await keyboard.up("ArrowDown");
}

test("a background glides between board and list", async ({ page }) => {
  const linkName = await newWorkspace(page);
  await createProject(page, linkName, "Planting", "PLANT");
  const view = page.getByRole("group", { name: "View" });
  const [board, list] = ["Board", "List"].map((name) =>
    view.getByRole("button", { name }),
  );
  await expectBehind(chosen(view), board);
  await list.click();
  await expectBehind(chosen(view), list);
  await expect(list).toHaveAttribute("aria-pressed", "true");
  await expect(board).toHaveAttribute("aria-pressed", "false");
  await board.hover();
  await expectBehind(pointed(view), board);
  await expectBehind(chosen(view), list);
});

test("a fainter background follows the mouse over the rows of lists", async ({
  page,
}) => {
  const linkName = await newWorkspace(page);
  await createProject(page, linkName, "Planting", "PLANT");
  await addTasks(page, "Dig the beds", "Buy seeds");
  await page.getByRole("button", { name: "List" }).click();
  const main = page.locator("main");
  const row = (text: string) =>
    main.getByRole("listitem").filter({ hasText: text });
  const expectToFollow = async (...texts: string[]) => {
    for (const text of texts) {
      await row(text).hover();
      await expectBehind(pointed(main), row(text));
    }
    await page.getByRole("heading", { level: 1 }).hover();
    await expect(pointed(main)).toHaveCount(0);
  };
  await expectToFollow("Dig the beds", "Buy seeds");
  // Next.js keeps the page someone leaves, but the mouse isn't there any more.
  await page.getByRole("link", { name: "Dig the beds" }).click();
  await expect(page).toHaveURL(`/${linkName}/PLANT-1`);
  await page
    .getByRole("navigation")
    .getByRole("link", { name: "Planting" })
    .click();
  await expect(row("Dig the beds")).toBeVisible();
  await expect(pointed(row("Dig the beds"))).toHaveCount(0);

  await page.goto(`/${linkName}/PLANT-1`);
  const saved = page.waitForResponse((answer) =>
    (answer.request().postData() ?? "").includes("assignee"),
  );
  await choose(page, "Assignee", "Dana Test");
  await saved;
  await page.goto(`/${linkName}/my-tasks`);
  await expectToFollow("Dig the beds");
  // Also behind what opens in the row.
  await page.getByRole("button", { name: "Edit PLANT-1" }).click();
  await expect(field(page, "Priority")).toBeVisible();
  await expectBehind(pointed(main), row("Dig the beds"));

  await page.goto(`/${linkName}/members`);
  await expectToFollow("Dana Test");
  // What the row opens isn't part of it, wherever the mouse is.
  await page.getByRole("button", { name: "Leave" }).click();
  await expect(page.getByRole("alertdialog")).toBeVisible();
  await expect(pointed(main)).toHaveCount(0);

  await page.goto(`/${linkName}/PLANT-2`);
  await page.getByRole("button", { name: "Move to Trash" }).click();
  await expect(page).toHaveURL(`/${linkName}/projects/PLANT`);
  await page.goto(`/${linkName}/trash`);
  await expectToFollow("Buy seeds");
});

test("one background follows the mouse and the keys in a menu", async ({
  page,
}) => {
  const linkName = await newWorkspace(page);
  await createProject(page, linkName, "Planting", "PLANT");
  await page.getByRole("button", { name: "Priority" }).click();
  const menu = page.getByRole("menu");
  const item = (name: string) => menu.getByRole("menuitemcheckbox", { name });
  await item("Urgent").hover();
  await expectOnlyBehind(menu, item("Urgent"));
  await item("Medium").hover();
  await expectOnlyBehind(menu, item("Medium"));
  await page.keyboard.press("ArrowDown");
  await expect(item("Low")).toBeFocused();
  await expectOnlyBehind(menu, item("Low"));
  await holdArrowDown(menu, ":focus");
  await page.mouse.move(0, 0);
  await item("High").hover();
  await expectOnlyBehind(menu, item("High"));
  await page.mouse.move(0, 0);
  await expect(menu.locator('[data-slot^="glide-"]')).toHaveCount(0);
});

test("one background follows the mouse and the keys in search", async ({
  page,
}) => {
  // So low that not all results fit.
  await page.setViewportSize({ width: 1280, height: 300 });
  const linkName = await newWorkspace(page);
  await createProject(page, linkName, "Planting", "PLANT");
  await addTasks(page, ...[1, 2, 3, 4, 5, 6].map((n) => `Dig bed ${n}`));
  await page.getByRole("button", { name: "Search" }).click();
  await field(page, "Search").fill("dig");
  const results = page.getByRole("listbox");
  const options = results.getByRole("option");
  const active = results.getByRole("option", { selected: true });
  await expect(options).toHaveCount(6);
  await expectOnlyBehind(results, options.nth(0));

  await options.nth(1).hover();
  await expect(options.nth(1)).toHaveAttribute("aria-selected", "true");
  await expectOnlyBehind(results, options.nth(1));
  // The keys go on from there. The mouse stays, while the results scroll.
  for (const at of [2, 3, 4, 5]) {
    await page.keyboard.press("ArrowDown");
    await expectOnlyBehind(results, options.nth(at));
    await expect(options.nth(at)).toHaveAttribute("aria-selected", "true");
    await expect(active).toHaveCount(1);
  }
  await holdArrowDown(results, "[aria-selected=true]");
});

test("one background follows the mouse and the keys in suggestions for a Mention", async ({
  page,
}) => {
  await page.goto("/sign-in");
  await signIn(page, "dana@example.com", seedPassword);
  await expect(page).toHaveURL("/acme-studio");
  await page.goto("/acme-studio/WEB-1");
  await field(page, "New Comment").pressSequentially("Ask @");
  const suggestions = page.getByRole("listbox");
  const options = suggestions.getByRole("option");
  await expectOnlyBehind(suggestions, options.nth(0));
  await options.nth(2).hover();
  await expectOnlyBehind(suggestions, options.nth(2));
  await page.keyboard.press("ArrowUp");
  await expectOnlyBehind(suggestions, options.nth(1));
  await expect(options.nth(1)).toHaveAttribute("aria-selected", "true");
  await holdArrowDown(suggestions, "[aria-selected=true]");
});

test("a page that was left during a glide has its background in place later", async ({
  page,
}) => {
  const linkName = await newWorkspace(page);
  await createProject(page, linkName, "Planting", "PLANT");
  const open = (name: string) =>
    page.getByRole("navigation").getByRole("link", { name }).click();
  await page.evaluate(() =>
    document.documentElement.style.setProperty("--motion", "3s"),
  );
  await page.getByRole("button", { name: "List" }).click();
  await open("Home");
  await expect(page.getByRole("heading", { name: "Home" })).toBeVisible();
  await open("Planting");
  await expect(page.getByRole("heading", { name: "Planting" })).toBeVisible();
  const view = page.getByRole("group", { name: "View" });
  await expectBehind(chosen(view), view.getByRole("button", { name: "List" }));
});
