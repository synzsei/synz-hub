import { createProject, expect, field, newWorkspace, test } from "./fixtures";

test("delete a Task and its Project, restore both, and empty the Trash", async ({
  page,
}) => {
  const linkName = await newWorkspace(page);
  await createProject(page, linkName, "Planting", "PLANT");
  for (const title of ["Dig", "Water"]) {
    await field(page, "New Task").fill(title);
    await page.getByRole("button", { name: "Add Task" }).click();
    await expect(field(page, "New Task")).toHaveValue("");
  }
  await page.getByRole("link", { name: "Dig" }).click();
  await page.getByRole("button", { name: "Move to Trash" }).click();
  await expect(page).toHaveURL(`/${linkName}/projects/PLANT`);
  await expect(page.getByRole("link", { name: "Water" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Dig" })).toHaveCount(0);

  await page.getByRole("link", { name: "Project settings" }).click();
  await page.getByRole("button", { name: "Move Project to Trash" }).click();
  await page
    .getByRole("button", { name: "Move to Trash", exact: true })
    .click();
  await expect(page).toHaveURL(`/${linkName}`);
  const sidebar = page.getByRole("navigation", { name: "Projects" });
  await expect(sidebar.getByRole("link", { name: "Planting" })).toHaveCount(0);

  await sidebar.getByRole("link", { name: "Trash" }).click();
  const items = page.getByRole("list", { name: "Trash" }).getByRole("listitem");
  await expect(items).toHaveCount(2);
  await expect(items.last()).toContainText("first restore Planting");
  await page.getByRole("button", { name: "Restore Planting" }).click();
  await page.getByRole("button", { name: "Restore Dig" }).click();
  await expect(items).toHaveCount(0);
  await sidebar.getByRole("link", { name: "Planting" }).click();
  await expect(page.getByRole("link", { name: "Dig" })).toBeVisible();

  await page.getByRole("link", { name: "Water" }).click();
  await page.getByRole("button", { name: "Move to Trash" }).click();
  await expect(page).toHaveURL(`/${linkName}/projects/PLANT`);
  await sidebar.getByRole("link", { name: "Trash" }).click();
  await page.getByRole("button", { name: "Empty Trash" }).click();
  await page.getByRole("button", { name: "Delete for good" }).click();
  await expect(page.getByText("The Trash is empty.")).toBeVisible();
  await page.reload();
  await expect(page.getByText("Nothing in the Trash.")).toBeVisible();
});
