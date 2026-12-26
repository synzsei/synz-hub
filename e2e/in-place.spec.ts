import {
  createProject,
  expect,
  field,
  newWorkspace,
  setMotion,
  test,
} from "./fixtures";
import type { Locator, Page } from "@playwright/test";

/** Notes at every frame how far down this is, whenever that has changed. */
const watchPlace = (element: Locator) =>
  element.evaluate((element) => {
    const places: number[] = [];
    Object.assign(window, { places });
    const look = () => {
      const top = Math.round(element.getBoundingClientRect().top + scrollY);
      if (top !== places.at(-1)) places.push(top);
      requestAnimationFrame(look);
    };
    look();
  });
const places = (page: Page) =>
  page.evaluate(() => (window as unknown as { places: number[] }).places);

async function openTask(page: Page) {
  const linkName = await newWorkspace(page);
  await createProject(page, linkName, "Planting", "PLANT");
  await field(page, "New Task").fill("Dig the beds");
  await page.getByRole("button", { name: "Add Task" }).click();
  await page.getByRole("link", { name: "Dig the beds" }).click();
  await expect(page).toHaveURL(`/${linkName}/PLANT-1`);
  const below = page.getByRole("heading", { name: "Timeline" });
  await expect(below).toBeVisible();
  return below;
}

test("a form that opens in place takes what's typed at once, and moves what's below", async ({
  page,
}) => {
  const below = await openTask(page);
  await watchPlace(below);
  const [closed] = await places(page);

  // Without waiting for anything between the click and the keys.
  await page.getByRole("button", { name: "Edit title" }).click();
  await page.keyboard.press("End");
  await page.keyboard.type(" today");
  await expect(field(page, "Title")).toHaveValue("Dig the beds today");
  await page.getByRole("button", { name: "Cancel" }).click();
  await expect(field(page, "Title")).toHaveCount(0);
  await expect.poll(async () => (await places(page)).at(-1)).toBe(closed);
  expect((await places(page)).length).toBeGreaterThan(3);

  // What was typed is gone, however soon it opens again.
  await page.getByRole("button", { name: "Edit title" }).click();
  await expect(field(page, "Title")).toHaveValue("Dig the beds");
  await page.getByRole("button", { name: "Cancel" }).click();

  await page.getByRole("button", { name: "Edit description" }).click();
  await page.keyboard.type("Weed first.");
  await expect(field(page, "Description")).toHaveValue("Weed first.");
});

test("a refused title comes back with what was typed, and the message leaves again", async ({
  page,
}) => {
  const below = await openTask(page);
  await page.route("**/api/workspaces/*/tasks/PLANT-1", (route) =>
    route.request().method() === "PATCH"
      ? route.fulfill({ status: 400, json: { message: "Not today." } })
      : route.continue(),
  );
  await page.getByRole("button", { name: "Edit title" }).click();
  await field(page, "Title").fill("Dig deeper");
  const box = await below.boundingBox();
  await page.getByRole("button", { name: "Save title" }).click();
  await expect(page.getByText("Not today.")).toBeVisible();
  await expect(field(page, "Title")).toHaveValue("Dig deeper");
  await expect
    .poll(async () => (await below.boundingBox())!.y)
    .toBeGreaterThan(box!.y);
  await page.getByRole("button", { name: "Cancel" }).click();
  await expect(page.getByText("Not today.")).toHaveCount(0);
});

test("a form opens and closes at once for those who asked for less motion", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  const below = await openTask(page);
  await watchPlace(below);
  await page.getByRole("button", { name: "Edit title" }).click();
  await expect(field(page, "Title")).toBeFocused();
  await expect.poll(async () => (await places(page)).length).toBe(2);
  await page.getByRole("button", { name: "Cancel" }).click();
  await expect.poll(async () => (await places(page)).length).toBe(3);
  const [closed, open, closedAgain] = await places(page);
  expect(open).toBeGreaterThan(closed);
  expect(closedAgain).toBe(closed);
});

test("a form that still opens can be sent", async ({ page }) => {
  await openTask(page);
  await setMotion(page, "60s");
  await page.getByRole("button", { name: "Edit description" }).click();
  await page.keyboard.type("Weed first.");
  await page
    .getByRole("button", { name: "Save description" })
    .click({ timeout: 5_000 });
  await expect(page.getByText("Weed first.")).toBeVisible();
  await expect(field(page, "Description")).toHaveCount(0);
});
