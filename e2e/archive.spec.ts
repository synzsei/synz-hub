import { createProject, expect, field, newWorkspace, test } from "./fixtures";

test("archive a Project, read it, and restore it", async ({ page }) => {
  const linkName = await newWorkspace(page);
  await createProject(page, linkName, "Planting", "PLANT");
  await field(page, "New Task").fill("Dig the beds");
  await page.getByRole("button", { name: "Add Task" }).click();
  await expect(page.getByRole("link", { name: "Dig the beds" })).toBeVisible();

  const sidebar = page.getByRole("navigation", { name: "Projects" });
  await page.getByRole("link", { name: "Project settings" }).click();
  await page.getByRole("button", { name: "Archive Project" }).click();
  await expect(sidebar.getByRole("link", { name: "Planting" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Save" })).toHaveCount(0);

  await sidebar.getByRole("link", { name: "Archived" }).click();
  // The page before has a link back to the Project, too.
  await expect(page.getByRole("heading", { name: "Archived" })).toBeVisible();
  await page.getByRole("link", { name: "Planting" }).click();
  await expect(field(page, "New Task")).toHaveCount(0);
  await page.getByRole("link", { name: "Dig the beds" }).click();
  await expect(field(page, "Status")).toBeDisabled();
  await expect(page.getByRole("button", { name: "Edit title" })).toHaveCount(0);

  await page.getByRole("button", { name: "Restore Project" }).click();
  await expect(field(page, "Status")).toBeEnabled();
  await expect(sidebar.getByRole("link", { name: "Planting" })).toBeVisible();
});
