import { createProject, expect, field, newWorkspace, test } from "./fixtures";

const SOON = { timeout: 20_000 };

test("an open page shows what others do, and says when it can't", async ({
  page,
  context,
}) => {
  const linkName = await newWorkspace(page);
  await createProject(page, linkName, "Planting", "PLANT");
  await field(page, "New Task").fill("Dig the beds");
  await page.getByRole("button", { name: "Add Task" }).click();

  const other = await context.newPage();
  await other.goto(`/${linkName}/projects/PLANT/settings`);
  await field(other, "Name").fill("Spring planting");

  // While the other tab is typing, this one renames the same Project.
  await page.goto(`/${linkName}/projects/PLANT/settings`);
  await field(page, "Description (optional)").fill("Beds 1 to 4.");
  await field(page, "Name").fill("Flowers");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByText("The changes are saved.")).toBeVisible();
  const sidebar = other.getByRole("navigation", { name: "Projects" });
  await expect(sidebar.getByRole("link", { name: "Flowers" })).toBeVisible(
    SOON,
  );
  await expect(field(other, "Name")).toHaveValue("Spring planting");

  // Only the name was changed there, so the description stays.
  await other.getByRole("button", { name: "Save" }).click();
  await expect(other.getByText("The changes are saved.")).toBeVisible();
  await expect(field(other, "Description (optional)")).toHaveValue(
    "Beds 1 to 4.",
  );
  await expect(field(page, "Name")).toHaveValue("Spring planting", SOON);

  await context.setOffline(true);
  const lost = page.getByText("This page may be out of date");
  await expect(lost).toBeVisible(SOON);
  await context.setOffline(false);
  await expect(lost).toHaveCount(0, SOON);
});
