import { createProject, expect, field, newWorkspace, test } from "./fixtures";

test("My Tasks shows what's assigned to the viewer, and edits it in place", async ({
  page,
}) => {
  const linkName = await newWorkspace(page);
  await createProject(page, linkName, "Planting", "PLANT");
  await field(page, "New Task").fill("Dig the beds");
  await page.getByRole("button", { name: "Add Task" }).click();
  await page.getByRole("link", { name: "Dig the beds" }).click();
  const saved = page.waitForResponse(
    (answer) => answer.request().method() === "PATCH",
  );
  await field(page, "Assignee").selectOption("Dana Test");
  await saved;

  await page.getByRole("link", { name: "My Tasks" }).click();
  const tasks = page.getByRole("list", { name: "My Tasks" });
  await expect(tasks.getByRole("link")).toHaveText(["PLANT-1Dig the beds"]);
  await page.getByRole("button", { name: "Edit PLANT-1" }).click();
  await field(page, "Due Date").fill("2020-02-29");
  await expect(tasks.getByRole("link")).toContainText("Overdue: Feb 29, 2020");
  await field(page, "Status").selectOption("Done");
  await page.getByRole("button", { name: "Close PLANT-1" }).click();
  await expect(tasks.getByRole("link")).toHaveCount(0);
  await page.getByRole("button", { name: "Show 1 finished" }).click();
  await expect(tasks.getByRole("link")).toHaveText([
    "PLANT-1Dig the bedsFeb 29, 2020",
  ]);
});
