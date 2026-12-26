import type { Page } from "@playwright/test";

import type { TaskList } from "../src/server/data/tasks";
import {
  createProject,
  expect,
  field,
  newWorkspace,
  placesSeen,
  settle,
  test,
  watch,
} from "./fixtures";

const SOON = { timeout: 20_000 };

const links = (page: Page) =>
  page.getByRole("listitem").getByRole("link", { name: /One|Two|Three/ });

const modes = ["no-preference", "reduce"] as const;

/** Whether an item is seen on its way when something is done. */
async function expectMotion(
  page: Page,
  mode: (typeof modes)[number],
  what: string,
  item: string,
  action: () => Promise<unknown>,
) {
  await settle(page);
  await watch(page, item);
  await action();
  const places = await placesSeen(page);
  expect
    .soft(places.length > 2, `${what}, ${mode}: ${places.join(" ")}`)
    .toBe(mode === "no-preference");
}

/** A Project with three Tasks of the viewer. */
async function setup(page: Page) {
  const linkName = await newWorkspace(page);
  await createProject(page, linkName, "Planting", "PLANT");
  const api = `/api/workspaces/${linkName}`;
  const [{ userId }] = await (await page.request.get(`${api}/members`)).json();
  const read = async (): Promise<TaskList> =>
    (await page.request.get(`${api}/projects/PLANT/tasks`)).json();
  const tasks = async () => (await read()).tasks;
  const statuses = async () => (await read()).statuses;
  /** Changes a Task from elsewhere, like someone else would. */
  const change = async (key: string, data: object) =>
    expect(await page.request.patch(`${api}/tasks/${key}`, { data })).toBeOK();
  for (const [i, title] of ["One", "Two", "Three"].entries()) {
    await field(page, "New Task").fill(title);
    await page.getByRole("button", { name: "Add Task" }).click();
    await expect(field(page, "New Task")).toHaveValue("");
    await change(`PLANT-${i + 1}`, {
      assigneeId: userId,
      priority: ["low", "none", "high"][i],
    });
  }
  return { linkName, userId, change, tasks, statuses };
}

test("Tasks glide in a Project's list, and from there to the board and back", async ({
  page,
}) => {
  const { linkName, change, statuses } = await setup(page);
  await page.goto(`/${linkName}/projects/PLANT`);
  for (const mode of modes) {
    await page.emulateMedia({ reducedMotion: mode });
    const button = (name: string) =>
      page.getByRole("button", { name, exact: true });

    await button("Board").click();
    await expect(links(page)).toHaveText(["One", "Two", "Three"], SOON);
    await expectMotion(
      page,
      mode,
      "from the board to the list",
      "Three",
      async () => {
        await button("List").click();
        await expect(links(page)).toHaveCount(3);
        await expect(page.getByRole("group", { name: "Board" })).toHaveCount(0);
      },
    );
    await expectMotion(page, mode, "sorting", "Three", async () => {
      await field(page, "Sort by").selectOption("Priority");
      await expect(links(page).first()).toContainText("Three");
    });
    await button("Priority").click();
    const low = page.getByRole("menuitemcheckbox", { name: "Low" });
    await expectMotion(page, mode, "leaving by a filter", "Two", async () => {
      await low.click();
      await expect(links(page)).toHaveCount(1);
    });
    await expectMotion(page, mode, "coming back", "Two", async () => {
      await low.click();
      await expect(links(page)).toHaveCount(3);
    });
    await page.keyboard.press("Escape");
    await field(page, "Sort by").selectOption("Board Order");
    const saved = page.waitForResponse(
      (answer) => answer.request().method() === "PATCH" && answer.ok(),
    );
    await expectMotion(page, mode, "moved in the list", "One", async () => {
      await page.getByRole("button", { name: "Move PLANT-1 to" }).click();
      await page.getByRole("menuitemradio", { name: "Done" }).click();
      const done = page.getByRole("region", { name: "Done 1" });
      await expect(links(page).and(done.getByRole("link"))).toHaveCount(1);
    });
    await saved;
    await expectMotion(
      page,
      mode,
      "from the list to the board",
      "Three",
      async () => {
        await button("Board").click();
        await expect(page.getByRole("group", { name: "Board" })).toBeVisible();
      },
    );

    // As it was, for the next round.
    const [{ id: statusId }] = await statuses();
    await change("PLANT-1", { statusId, above: null, below: "PLANT-2" });
  }
});

test("others' changes glide in My Tasks and the Inbox", async ({ page }) => {
  const { linkName, userId, change, tasks, statuses } = await setup(page);
  // The Inbox gets whatever this holds.
  let ids: number[] = [];
  await page.route("**/notifications", (route) =>
    route.fulfill({
      json: ids.map((id) => ({
        id,
        reason: "assigned",
        by: null,
        task: { key: `PLANT-${id}`, title: ["One", "Two"][id - 1] },
        commentId: null,
        at: "2027-01-05T10:00:00.000Z",
        isRead: true,
      })),
    }),
  );

  for (const mode of modes) {
    await page.emulateMedia({ reducedMotion: mode });
    await page.goto(`/${linkName}/my-tasks`);
    await expect(links(page)).toHaveCount(3);
    await expectMotion(
      page,
      mode,
      "closing up in My Tasks",
      "Three",
      async () => {
        await change("PLANT-2", { assigneeId: null });
        await expect(links(page)).toHaveCount(2, SOON);
      },
    );
    await expectMotion(page, mode, "leaving My Tasks", "Three", async () => {
      await page.getByRole("button", { name: "Edit PLANT-3" }).click();
      // Its fields only show as far as there's room already.
      await settle(page);
      await field(page, "Status").click();
      await page.getByRole("menuitemradio", { name: "Done" }).click();
      await page.getByRole("button", { name: "Close PLANT-3" }).click();
      await expect(links(page)).toHaveCount(1);
    });
    await expect
      .poll(async () => (await tasks()).find(({ key }) => key === "PLANT-3"))
      .toMatchObject({ statusId: (await statuses())[3].id });

    await page.goto(`/${linkName}/inbox`);
    ids = [1];
    await expect(links(page)).toHaveCount(1, SOON);
    await expectMotion(
      page,
      mode,
      "making room in the Inbox",
      "One",
      async () => {
        ids = [2, 1];
        await expect(links(page)).toHaveCount(2, SOON);
      },
    );
    ids = [];

    // As it was, for the next round.
    const [{ id: statusId }] = await statuses();
    await change("PLANT-2", { assigneeId: userId });
    for (const key of ["PLANT-2", "PLANT-3"]) {
      await change(key, { statusId, above: null, below: null });
    }
  }
});
