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

test("filters chosen right after each other are all kept", async ({ page }) => {
  const linkName = await newWorkspace(page);
  await createProject(page, linkName, "Planting", "PLANT");
  await page.getByRole("button", { name: "Priority" }).click();
  // Faster than Next.js notices that the address is another.
  await page
    .getByRole("menuitemcheckbox")
    .filter({ hasText: /High|Low/ })
    .evaluateAll((choices: HTMLElement[]) =>
      choices.forEach((choice) => choice.click()),
    );
  await expect(page).toHaveURL(/\?priority=high&priority=low$/);
});

test("going back from a Task keeps its Project as it was left", async ({
  page,
}) => {
  const linkName = await newWorkspace(page);
  await createProject(page, linkName, "Planting", "PLANT");
  for (const [title, dueDate] of [
    ["Water", "2027-05-02"],
    ["Dig", "2027-05-01"],
    ["Weed", null],
  ]) {
    const api = `/api/workspaces/${linkName}`;
    const created = await page.request.post(`${api}/projects/PLANT/tasks`, {
      data: { title },
    });
    const { key } = await created.json();
    await page.request.patch(`${api}/tasks/${key}`, { data: { dueDate } });
  }
  const left = `/${linkName}/projects/PLANT?due=none&sort=due&due=week`;
  const content = page.locator("#page");
  const task = content.getByRole("link", { name: "Weed" });
  const back = content.getByRole("link", { name: "Planting", exact: true });
  const heading = page.getByRole("heading", { name: "Weed", level: 1 });
  const expectAsLeft = async () => {
    await expect(page).toHaveURL(left);
    await expect(page.getByText("1 of 3 Tasks fit")).toBeVisible();
    await expect(field(page, "Sort by")).toHaveValue("due");
    await expect(
      page.getByRole("button", { name: "List", exact: true }),
    ).toHaveAttribute("aria-pressed", "true");
  };
  await page.goto(left);
  await page.getByRole("button", { name: "List", exact: true }).click();
  await expectAsLeft();

  await task.click();
  await expect(heading).toBeVisible();
  await back.click();
  await expectAsLeft();

  // Also after loading the Task's page again, and after coming back to it.
  await task.click();
  await expect(heading).toBeVisible();
  await page.reload();
  await back.click();
  await expectAsLeft();
  await page.goBack();
  await expect(heading).toBeVisible();
  await back.click();
  await expectAsLeft();

  // From elsewhere, there's nothing to go back to.
  await page.getByRole("button", { name: "Search" }).click();
  await field(page, "Search").fill("Weed");
  await page.getByRole("option", { name: "Weed" }).click();
  await expect(heading).toBeVisible();
  await back.click();
  await expect(page).toHaveURL(`/${linkName}/projects/PLANT`);
  await expect(content.getByRole("link", { name: "Water" })).toBeVisible();

  // A Task that goes to the Trash leads back there too.
  await page.goto(left);
  await task.click();
  await page.getByRole("button", { name: "Move to Trash" }).click();
  await expect(page).toHaveURL(left);
  await expect(page.getByText("0 of 2 Tasks fit")).toBeVisible();
});
