import {
  createProject,
  createWorkspace,
  expect,
  field,
  linkFromEmail,
  newEmail,
  newLinkName,
  newWorkspace,
  signUp,
  test,
} from "./fixtures";

test("create a Project, find it in the sidebar, and edit it", async ({
  page,
}) => {
  const email = newEmail();
  const linkName = newLinkName();
  await page.goto("/sign-up");
  await signUp(page, email, "correct-horse");
  await page.goto(await linkFromEmail(email));
  await createWorkspace(page, "Garden Club", linkName);
  await expect(page.getByText("There are no Projects yet")).toBeVisible();

  const sidebar = page.getByRole("navigation", { name: "Projects" });
  await sidebar.getByRole("link", { name: "New Project" }).click();
  await field(page, "Name").fill("Spring planting");
  await expect(field(page, "Prefix")).toHaveValue("SP");
  await field(page, "Prefix").fill("seed1");
  await page.getByRole("button", { name: "Create Project" }).click();
  await expect(page.getByText("2–5 capital letters")).toBeVisible();
  await field(page, "Prefix").fill("seed");
  await field(page, "Description (optional)").fill("Beds 1 to 4.");
  await page.getByRole("radio", { name: "green" }).check({ force: true });
  await page.getByRole("button", { name: "Create Project" }).click();

  await expect(page).toHaveURL(`/${linkName}/projects/SEED`);
  await expect(
    page.getByRole("heading", { name: "Spring planting" }),
  ).toBeVisible();
  await expect(page.getByText("Beds 1 to 4.")).toBeVisible();
  await expect(
    sidebar.getByRole("link", { name: "Spring planting" }),
  ).toHaveAttribute("aria-current", "page");

  // The prefix stays taken.
  await sidebar.getByRole("link", { name: "New Project" }).click();
  await expect(field(page, "Name")).toHaveValue("");
  await field(page, "Name").fill("Seeds");
  await field(page, "Prefix").fill("SEED");
  await page.getByRole("button", { name: "Create Project" }).click();
  await expect(page.getByText("SEED was already used")).toBeVisible();

  await sidebar.getByRole("link", { name: "Spring planting" }).click();
  await page.getByRole("link", { name: "Project settings" }).click();
  await expect(page.getByRole("radio", { name: "green" })).toBeChecked();
  await field(page, "Name").fill("Summer planting");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByText("The changes are saved.")).toBeVisible();
  await expect(
    sidebar.getByRole("link", { name: "Summer planting" }),
  ).toBeVisible();

  await page.goto(`/${linkName}/projects/NONE`);
  await expect(
    page.getByRole("heading", { name: "Page not found" }),
  ).toBeVisible();
});

test("change a Project's Statuses, and move Tasks out of a deleted one", async ({
  page,
}) => {
  const linkName = await newWorkspace(page);
  await createProject(page, linkName, "Planting", "PLANT");
  await field(page, "New Task").fill("Dig the beds");
  await page.getByRole("button", { name: "Add Task" }).click();
  await expect(page.getByText("PLANT-1")).toBeVisible();

  await page.getByRole("link", { name: "Project settings" }).click();
  const statuses = page.getByRole("list", { name: "Statuses" });
  const names = statuses.getByRole("listitem").locator("p:first-child");
  await page.getByRole("button", { name: "Add a Status" }).click();
  await field(page, "Status name").fill("Ready");
  await field(page, "Category").selectOption("Not started");
  await page.getByRole("button", { name: "Add Status" }).click();
  await expect(names).toHaveText([
    "Todo",
    "Ready",
    "In Progress",
    "In Review",
    "Done",
    "Canceled",
  ]);
  await page.getByRole("button", { name: "Move Ready up" }).click();
  await expect(names.first()).toHaveText("Ready");

  await page.getByRole("button", { name: "Delete Done" }).click();
  await page.getByRole("button", { name: "Delete Done" }).last().click();
  await expect(page.getByText("at least one Status")).toBeVisible();
  await page.getByRole("button", { name: "Delete Todo" }).click();
  await expect(field(page, "Move its Task to")).toContainText("Ready");
  await page.getByRole("button", { name: "Delete Todo" }).last().click();
  await expect(names).toHaveCount(5);
  await expect(statuses.getByRole("listitem").first()).toContainText(
    "Not started, 1 Task",
  );
});
