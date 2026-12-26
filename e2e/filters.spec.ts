import {
  choose,
  createProject,
  expect,
  field,
  newWorkspace,
  test,
} from "./fixtures";

test("filter and sort Tasks, and open the same view from its link", async ({
  page,
  context,
}) => {
  const linkName = await newWorkspace(page);
  await createProject(page, linkName, "Planting", "PLANT");
  for (const title of ["Water", "Dig", "Weed"]) {
    await field(page, "New Task").fill(title);
    await page.getByRole("button", { name: "Add Task" }).click();
    await expect(field(page, "New Task")).toHaveValue("");
  }
  const set = async (title: string, name: string, option: string) => {
    await page.getByRole("link", { name: title }).click();
    const saved = page.waitForResponse(
      (answer) => answer.request().method() === "PATCH",
    );
    await choose(page, name, option);
    await saved;
    await page.goBack();
  };
  await set("Dig", "Priority", "High");
  await set("Weed", "Priority", "Urgent");

  const tasks = page
    .getByRole("region", { name: /^Todo / })
    .getByRole("listitem")
    .getByRole("link");
  await expect(tasks).toHaveText(["Water", "Dig", "Weed"]);
  await page.getByRole("button", { name: "Priority" }).click();
  await page.getByRole("menuitemcheckbox", { name: "High" }).click();
  await expect(tasks).toHaveText(["Dig"]);
  await page.getByRole("menuitemcheckbox", { name: "Urgent" }).click();
  await page.keyboard.press("Escape");
  await expect(page.getByText("2 of 3 Tasks fit")).toBeVisible();
  await field(page, "Sort by").selectOption("Priority");
  await expect(tasks).toHaveText(["Weed", "Dig"]);

  await page.getByRole("button", { name: "List", exact: true }).click();
  await expect(tasks).toHaveCount(2);
  const other = await context.newPage();
  await other.goto(page.url());
  await expect(other.getByText("2 of 3 Tasks fit")).toBeVisible();
  await expect(field(other, "Sort by")).toHaveValue("priority");

  await page.getByRole("button", { name: "Clear filters" }).click();
  await expect(tasks).toHaveCount(3);
  await expect(page).toHaveURL(/\/PLANT\?sort=priority$/);
  // Nonsense in a link is ignored.
  await page.goto(`/${linkName}/projects/PLANT?priority=x&due=never&sort=y`);
  await expect(tasks).toHaveCount(3);
});
