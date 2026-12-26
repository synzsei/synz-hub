import { createProject, expect, field, newWorkspace, test } from "./fixtures";

test("find a Task by a word in a Comment, by keyboard", async ({ page }) => {
  const linkName = await newWorkspace(page);
  await createProject(page, linkName, "Planting", "PLANT");
  await field(page, "New Task").fill("Dig the beds");
  await page.getByRole("button", { name: "Add Task" }).click();
  await page.getByRole("link", { name: "Dig the beds" }).click();
  await field(page, "New Comment").fill("Mind the irrigation pipe.");
  const saved = page.waitForResponse(
    (answer) => answer.request().method() === "POST",
  );
  await page.getByRole("button", { name: "Comment", exact: true }).click();
  await saved;

  await page.goto(`/${linkName}/members`);
  await expect(page.getByRole("button", { name: "Search" })).toBeVisible();
  await page.keyboard.press("ControlOrMeta+k");
  await expect(page.getByRole("combobox", { name: "Search" })).toBeFocused();
  await page.keyboard.type("irrig");
  const results = page.getByRole("listbox").getByRole("option");
  await expect(results.first()).toContainText("Dig the beds");
  await expect(results.first()).toContainText(
    "Comment: Mind the irrigation pipe.",
  );
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(new RegExp(`/${linkName}/PLANT-1#comment-`));

  await page.getByRole("button", { name: "Search" }).click();
  await field(page, "Search").fill("plant");
  await results.filter({ hasText: "Project" }).click();
  await expect(page).toHaveURL(`/${linkName}/projects/PLANT`);
});

test("the shortcut for search also works while the app still starts", async ({
  page,
}) => {
  const linkName = await newWorkspace(page);
  let start = () => {};
  const started = new Promise<void>((done) => (start = done));
  await page.route("**/*.js", async (route) => {
    await started;
    await route.continue();
  });
  await page.goto(`/${linkName}/members`, { waitUntil: "commit" });
  await expect(page.getByRole("button", { name: "Search" })).toBeVisible();
  await page.keyboard.press("ControlOrMeta+k");
  start();
  await expect(page.getByRole("combobox", { name: "Search" })).toBeFocused();

  // It was only pressed once.
  await page.keyboard.press("Escape");
  await page.getByRole("link", { name: "Settings" }).click();
  await expect(page.getByRole("heading", { name: "Settings" })).toBeVisible();
  await expect(page.getByRole("dialog")).toHaveCount(0);
});
