import {
  choose,
  createProject,
  expect,
  field,
  newWorkspace,
  settle,
  test,
} from "./fixtures";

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

test("others' changes wait while a Task is dragged, or someone types", async ({
  page,
  context,
}) => {
  const linkName = await newWorkspace(page);
  await createProject(page, linkName, "Planting", "PLANT");
  for (const title of ["One", "Two", "Three"]) {
    await field(page, "New Task").fill(title);
    await page.getByRole("button", { name: "Add Task" }).click();
    await expect(field(page, "New Task")).toHaveValue("");
  }
  const other = await context.newPage();
  await other.goto(`/${linkName}/projects/PLANT`);
  /** Moves a Task in the other tab, and waits until this one was told. */
  const moveMeanwhile = async (key: string, status: string) => {
    const saved = other.waitForResponse(
      (answer) => answer.request().method() === "PATCH" && answer.ok(),
    );
    await other.getByRole("button", { name: `Move ${key} to` }).click();
    await other.getByRole("menuitemradio", { name: status }).click();
    await saved;
    const told = await page.waitForResponse(
      (answer) =>
        answer.request().method() === "GET" &&
        answer.url().endsWith("/projects/PLANT/tasks"),
      SOON,
    );
    await told.finished();
    // Time to show it, if it didn't wait.
    await page.waitForTimeout(300);
  };
  const column = (name: string) =>
    page.getByRole("region", { name: new RegExp(`^${name} `) });
  const cards = (name: string) =>
    column(name).getByRole("listitem").getByRole("link");

  await settle(page);
  const [from, to] = [
    (await cards("Todo").first().boundingBox())!,
    (await column("In Progress").boundingBox())!,
  ];
  await page.mouse.move(from.x + 20, from.y + 8);
  await page.mouse.down();
  await page.mouse.move(to.x + 30, to.y + 60, { steps: 12 });
  await expect(cards("In Progress")).toHaveText(["One"]);
  await moveMeanwhile("PLANT-2", "Done");
  await expect(cards("Todo")).toHaveText(["Two", "Three"]);
  await page.mouse.up();
  // Right after, and not with the next refresh.
  await expect(cards("Done")).toHaveText(["Two"], { timeout: 2_000 });
  await expect(cards("In Progress")).toHaveText(["One"]);

  await field(page, "New Task").press("a");
  const keys = setInterval(() => void page.keyboard.press("a"), 1_000);
  await moveMeanwhile("PLANT-3", "Done").finally(() => clearInterval(keys));
  await expect(cards("Todo")).toHaveText(["Three"]);
  await expect(field(page, "New Task")).toHaveValue(/^a+$/);
  await field(page, "New Task").blur();
  await expect(cards("Done")).toHaveText(["Two", "Three"], { timeout: 2_000 });
});

test("a press right after typing counts, though others' changes waited", async ({
  page,
}) => {
  const linkName = await newWorkspace(page);
  await createProject(page, linkName, "Planting", "PLANT");
  const api = `/api/workspaces/${linkName}`;
  await page.request.post(`${api}/projects/PLANT/tasks`, {
    data: { title: "Dig the beds" },
  });
  await page.goto(`/${linkName}/PLANT-1`);
  await field(page, "New Comment").pressSequentially("Is it dry?");
  const comments = page
    .getByRole("region", { name: "Timeline" })
    .getByRole("listitem")
    .filter({ hasText: /raining|dry/ });
  const button = page.getByRole("button", { name: "Comment", exact: true });
  await button.scrollIntoViewIfNeeded();

  // Someone else adds one meanwhile, and this page is told.
  await page.request.post(`${api}/tasks/PLANT-1/comments`, {
    data: { text: "It is raining." },
  });
  const keys = setInterval(() => void page.keyboard.press("?"), 1_000);
  const told = await page
    .waitForResponse(
      (answer) =>
        answer.request().method() === "GET" &&
        answer.url().endsWith("/timeline"),
      SOON,
    )
    .finally(() => clearInterval(keys));
  await told.finished();
  await page.waitForTimeout(300);
  await expect(comments).toHaveCount(0);

  const { x, y, width, height } = (await button.boundingBox())!;
  await page.mouse.move(x + width / 2, y + height / 2);
  await page.mouse.down();
  // As long as a finger takes. Nothing moves away from under it.
  await page.waitForTimeout(150);
  expect(await button.boundingBox()).toEqual({ x, y, width, height });
  await page.mouse.up();
  await expect(comments).toHaveText([/It is raining/, /Is it dry/], {
    timeout: 2_000,
  });
  await expect(field(page, "New Comment")).toHaveValue("");
});

test("a page that's opened from search shows the newest at once", async ({
  page,
}) => {
  const linkName = await newWorkspace(page);
  await createProject(page, linkName, "Planting", "PLANT");
  await field(page, "New Task").fill("Dig the beds");
  await page.getByRole("button", { name: "Add Task" }).click();
  await page.getByRole("link", { name: "Dig the beds" }).click();
  const saved = page.waitForResponse(
    (answer) => answer.request().method() === "PATCH" && answer.ok(),
  );
  await choose(page, "Status", "Done");
  await saved;

  // The board was kept as it was left, and typing is over with Enter.
  await page.keyboard.press("ControlOrMeta+k");
  await page.keyboard.type("Planting");
  await expect(page.getByRole("option", { name: "Planting" })).toBeVisible();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("group", { name: "Board" })).toBeVisible();
  await expect(
    page
      .getByRole("region", { name: /^Done / })
      .getByRole("link", { name: "Dig the beds" }),
  ).toBeVisible({ timeout: 1_500 });
});

test.describe("with a touchscreen", () => {
  test.use({ hasTouch: true });

  test("others' changes wait while a finger holds a Task", async ({ page }) => {
    const linkName = await newWorkspace(page);
    await createProject(page, linkName, "Planting", "PLANT");
    for (const title of ["One", "Two"]) {
      await field(page, "New Task").fill(title);
      await page.getByRole("button", { name: "Add Task" }).click();
      await expect(field(page, "New Task")).toHaveValue("");
    }
    await field(page, "New Task").blur();
    await settle(page);
    const column = (name: string) =>
      page.getByRole("region", { name: new RegExp(`^${name} `) });
    const cards = (name: string) =>
      column(name).getByRole("listitem").getByRole("link");
    const [from, to] = [
      (await cards("Todo").first().boundingBox())!,
      (await column("In Progress").boundingBox())!,
    ];
    const finger = await page.context().newCDPSession(page);
    const touch = (type: "Start" | "Move" | "End", x?: number, y?: number) =>
      finger.send("Input.dispatchTouchEvent", {
        type: `touch${type}`,
        touchPoints: x === undefined ? [] : [{ x, y: y! }],
      });

    await touch("Start", from.x + 20, from.y + 8);
    // It takes a moment, because a swipe scrolls.
    await expect(
      page.getByRole("status", { name: "Moves on the board" }),
    ).toHaveText("Picked up PLANT-1: Todo, 1 of 2.");
    await touch("Move", to.x + 30, to.y + 60);
    await expect(cards("In Progress")).toHaveText(["One"]);

    const api = `/api/workspaces/${linkName}`;
    const { statuses } = await (
      await page.request.get(`${api}/projects/PLANT/tasks`)
    ).json();
    const done = statuses.find(({ name }: { name: string }) => name === "Done");
    const saved = await page.request.patch(`${api}/tasks/PLANT-2`, {
      data: { statusId: done.id },
    });
    expect(saved.ok()).toBe(true);
    const told = await page.waitForResponse(
      (answer) => answer.url().endsWith("/projects/PLANT/tasks"),
      SOON,
    );
    await told.finished();
    // Time to show it, if it didn't wait.
    await page.waitForTimeout(300);
    await expect(cards("Todo")).toHaveText(["Two"]);

    await touch("End");
    // Right after, and not with the next refresh.
    await expect(cards("Done")).toHaveText(["Two"], { timeout: 2_000 });
    await expect(cards("In Progress")).toHaveText(["One"]);
  });
});
