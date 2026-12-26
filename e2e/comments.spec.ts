import {
  choose,
  createProject,
  expect,
  field,
  newWorkspace,
  test,
} from "./fixtures";

test("write, edit and delete a Comment between the changes to a Task", async ({
  page,
}) => {
  const linkName = await newWorkspace(page);
  await createProject(page, linkName, "Planting", "PLANT");
  await field(page, "New Task").fill("Dig the beds");
  await page.getByRole("button", { name: "Add Task" }).click();
  await page.getByRole("link", { name: "Dig the beds" }).click();

  const timeline = page
    .getByRole("region", { name: "Timeline" })
    .getByRole("listitem");
  await expect(timeline).toHaveText([/^Dana Test created this Task/]);
  await field(page, "New Comment").fill("Is the soil **dry**?");
  await page.getByRole("button", { name: "Preview" }).last().click();
  await expect(
    page.getByRole("region", { name: "New Comment preview" }),
  ).toContainText("Is the soil dry?");
  await page.getByRole("button", { name: "Comment", exact: true }).click();
  await expect(timeline.last().locator("strong")).toHaveText("dry");
  await expect(field(page, "New Comment")).toHaveValue("");
  await choose(page, "Status", "Done");
  await expect(timeline.last()).toContainText(
    "Dana Test moved this from Todo to Done",
  );

  await page.getByRole("button", { name: "Edit this Comment" }).click();
  await field(page, "Edit Comment").fill("Is the soil wet?");
  await page.getByRole("button", { name: "Save Comment" }).click();
  await expect(timeline.nth(1)).toContainText("edited");
  await expect(timeline.nth(1)).toContainText("Is the soil wet?");

  await page.getByRole("button", { name: "Delete this Comment" }).click();
  const deleted = page.waitForResponse(
    (answer) => answer.request().method() === "DELETE",
  );
  await page.getByRole("button", { name: "Delete Comment" }).click();
  await expect(timeline).toHaveCount(2);
  await deleted;
  await page.reload();
  await expect(timeline).toHaveCount(2);
});
