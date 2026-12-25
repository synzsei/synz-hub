import type { Locator, Page } from "@playwright/test";

import { createProject, expect, field, newWorkspace, test } from "./fixtures";

const link = (page: Page, name: string) =>
  page.getByRole("navigation").getByRole("link", { name, exact: true });

/** The backgrounds of the open page's link, and of the one under the mouse. */
const chosen = (page: Page) => page.locator('[data-slot="glide-chosen"]');
const pointed = (page: Page) => page.locator('[data-slot="glide-pointed"]');

/** Waits until a background lies exactly behind this, and nowhere else. */
async function expectBehind(background: Locator, item: Locator) {
  await expect(background).toHaveCount(1);
  await expect(async () => {
    const [actual, wanted] = [
      await background.boundingBox(),
      await item.boundingBox(),
    ];
    for (const side of ["x", "y", "width", "height"] as const) {
      expect(actual![side]).toBeCloseTo(wanted![side], 0);
    }
  }).toPass();
}

test("the sidebar shows which page is open", async ({ page }) => {
  const linkName = await newWorkspace(page);
  await createProject(page, linkName, "Planting", "PLANT");
  await expectBehind(chosen(page), link(page, "Planting"));
  await expect(link(page, "Planting")).toHaveAttribute("aria-current", "page");

  // To another group, and on before the background gets there.
  await link(page, "Members").click();
  await link(page, "Inbox").click();
  await expect(page).toHaveURL(`/${linkName}/inbox`);
  await expectBehind(chosen(page), link(page, "Inbox"));
  await expect(link(page, "Inbox")).toHaveAttribute("aria-current", "page");
  await expect(link(page, "Members")).not.toHaveAttribute("aria-current");

  // A Task belongs to its Project, but isn't the Project's own page.
  await link(page, "Planting").click();
  await field(page, "New Task").fill("Dig the beds");
  await page.getByRole("button", { name: "Add Task" }).click();
  await page.getByRole("link", { name: "Dig the beds" }).click();
  await expect(page).toHaveURL(`/${linkName}/PLANT-1`);
  await expectBehind(chosen(page), link(page, "Planting"));
  await expect(link(page, "Planting")).not.toHaveAttribute("aria-current");

  // A page that isn't in the sidebar.
  await page.goto(`/${linkName}/projects/PLANT/settings`);
  await expect(link(page, "Planting")).toBeVisible();
  await expect(chosen(page)).toHaveCount(0);
});

test("the sidebar's background never leaves the sidebar", async ({ page }) => {
  const linkName = await newWorkspace(page);
  await page.goto(`/${linkName}/settings`);
  await expectBehind(chosen(page), link(page, "Settings"));
  // Opening another page scrolls back up, while the sidebar stays in place.
  await page.addStyleTag({ content: "#page { min-height: 3000px }" });
  await page.evaluate(() => scrollTo(0, 1500));
  await expect.poll(() => page.evaluate(() => scrollY)).toBe(1500);
  const lowest = page.evaluate(async () => {
    let lowest = 0;
    const end = performance.now() + 1500;
    while (performance.now() < end) {
      await new Promise(requestAnimationFrame);
      const background = document.querySelector('[data-slot="glide-chosen"]');
      const { bottom = 0 } = background?.getBoundingClientRect() ?? {};
      lowest = Math.max(lowest, bottom);
    }
    return lowest;
  });
  await link(page, "Inbox").click();
  expect(await lowest).toBeLessThan(800);
  expect(await page.evaluate(() => scrollY)).toBe(0);
  await expectBehind(chosen(page), link(page, "Inbox"));
});

test("a fainter background follows the mouse in the sidebar", async ({
  page,
}) => {
  const linkName = await newWorkspace(page);
  await page.goto(`/${linkName}/inbox`);
  await link(page, "Members").hover();
  await expectBehind(pointed(page), link(page, "Members"));
  await link(page, "Trash").hover();
  await expectBehind(pointed(page), link(page, "Trash"));
  // What's chosen stays where it is.
  await expectBehind(chosen(page), link(page, "Inbox"));
  await page.getByRole("heading", { name: "Inbox" }).hover();
  await expect(pointed(page)).toHaveCount(0);
});

test.describe("on a touch screen", () => {
  test.use({ hasTouch: true });

  test("no background follows the finger", async ({ page }) => {
    const linkName = await newWorkspace(page);
    await page.goto(`/${linkName}/inbox`);
    await expectBehind(chosen(page), link(page, "Inbox"));
    await link(page, "Members").tap();
    await expect(page).toHaveURL(`/${linkName}/members`);
    await expectBehind(chosen(page), link(page, "Members"));
    await expect(pointed(page)).toHaveCount(0);
  });
});
