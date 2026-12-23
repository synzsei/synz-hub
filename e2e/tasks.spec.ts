import { createProject, expect, field, newWorkspace, test } from "./fixtures";

test("create, edit and move a Task", async ({ page }) => {
  const linkName = await newWorkspace(page);
  await createProject(page, linkName, "Planting", "PLANT");

  await page.getByRole("button", { name: "List" }).click();
  await field(page, "New Task").fill("Dig the beds");
  await page.getByRole("button", { name: "Add Task" }).click();
  const todo = page.getByRole("region", { name: "Todo" });
  await expect(todo.getByRole("link")).toHaveText(["PLANT-1Dig the beds"]);

  // The next one can be typed right away, this time with a description.
  await expect(field(page, "New Task")).toHaveValue("");
  await field(page, "New Task").fill("Buy seeds");
  await page.getByRole("button", { name: "Add a description" }).click();
  await field(page, "Description").fill(
    "- **Peas**\n- Beans\n\n<b id=evil>no</b>",
  );
  await page.getByRole("button", { name: "Preview" }).click();
  const preview = page.getByRole("region", { name: "Description preview" });
  await expect(preview.locator("strong")).toHaveText("Peas");
  await page.getByRole("button", { name: "Add Task" }).click();
  await expect(todo.getByRole("listitem")).toHaveCount(2);

  await todo.getByRole("link", { name: "Buy seeds" }).click();
  await expect(page).toHaveURL(`/${linkName}/PLANT-2`);
  await expect(page).toHaveTitle("PLANT-2 Buy seeds · Synz Hub");
  await expect(page.locator("strong")).toHaveText("Peas");
  await expect(page.locator("#evil")).toHaveCount(0);

  await page.getByRole("button", { name: "Edit title" }).click();
  await field(page, "Title").fill("Order seeds");
  await page.getByRole("button", { name: "Save title" }).click();
  await expect(
    page.getByRole("heading", { name: "Order seeds" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Edit description" }).click();
  await field(page, "Description").fill("Peas only.");
  await page.getByRole("button", { name: "Save description" }).click();
  await expect(
    page.getByRole("region", { name: "Description" }).getByText("Peas only."),
  ).toBeVisible();
  // Each of these is saved as soon as it's chosen, one after the other.
  const saved = page.waitForResponse((answer) =>
    (answer.request().postData() ?? "").includes("statusId"),
  );
  await field(page, "Assignee").selectOption("Dana Test");
  await field(page, "Priority").selectOption("High");
  await field(page, "Due Date").fill("2020-02-29");
  await expect(page.getByText("Overdue: Feb 29, 2020")).toBeVisible();
  await field(page, "Status").selectOption("Done");
  await expect(page.getByText("Overdue")).toHaveCount(0);
  expect((await saved).ok()).toBe(true);

  await page.reload();
  await expect(
    page.getByRole("heading", { name: "Order seeds" }),
  ).toBeVisible();
  await expect(field(page, "Status").locator("option:checked")).toHaveText(
    "Done",
  );

  await page.getByRole("link", { name: "Planting" }).first().click();
  await expect(
    page.getByRole("region", { name: "Done" }).getByRole("link"),
  ).toHaveText(["PLANT-2Order seedsHighFeb 29, 2020Dana Test"]);
  await expect(todo.getByRole("listitem")).toHaveCount(1);
  await expect(page.getByText("50% done")).toBeVisible();

  // In another Project it gets another key, and the old one leads there.
  await createProject(page, linkName, "Harvest", "HARV");
  await page.goto(`/${linkName}/PLANT-1`);
  await page.getByRole("button", { name: "Move to another Project" }).click();
  await page.getByRole("button", { name: "Move Task" }).click();
  await expect(page).toHaveURL(`/${linkName}/HARV-1`);
  await page.goto(`/${linkName}/PLANT-1`);
  await expect(page).toHaveURL(`/${linkName}/HARV-1`);
  await expect(
    page.getByRole("heading", { name: "Dig the beds" }),
  ).toBeVisible();

  // Small letters lead to the same Task.
  await page.goto(`/${linkName}/plant-2`);
  await expect(page).toHaveURL(`/${linkName}/PLANT-2`);
  await page.goto(`/${linkName}/PLANT-3`);
  await expect(
    page.getByRole("heading", { name: "Page not found" }),
  ).toBeVisible();
});
