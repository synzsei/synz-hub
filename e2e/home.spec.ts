import type { Page } from "@playwright/test";

import { createProject, expect, newWorkspace, settle, test } from "./fixtures";

const SOON = { timeout: 20_000 };

/** The day it is this many days from now, in a timezone. */
const day = (days: number, timeZone?: string) =>
  new Date(Date.now() + days * 86_400_000).toLocaleDateString("sv", {
    timeZone,
  });

/** Saves Tasks without the forms, which other tests cover. */
async function addTasks(
  page: Page,
  linkName: string,
  prefix: string,
  tasks: {
    title: string;
    dueDate?: string;
    status?: string;
    isMine?: boolean;
  }[],
) {
  const api = `/api/workspaces/${linkName}`;
  const read = async (path: string) =>
    (await page.request.get(`${api}/${path}`)).json();
  const { members, statuses } = await read(`projects/${prefix}/tasks`);
  const keys: string[] = [];
  for (const { title, dueDate, status = "Todo", isMine = true } of tasks) {
    const created = await page.request.post(`${api}/projects/${prefix}/tasks`, {
      data: { title },
    });
    const { key } = await created.json();
    const saved = await page.request.patch(`${api}/tasks/${key}`, {
      data: {
        ...(isMine && { assigneeId: members[0].userId }),
        ...(dueDate && { dueDate }),
        statusId: statuses.find(({ name }: { name: string }) => name === status)
          .id,
      },
    });
    expect(saved.ok()).toBe(true);
    keys.push(key);
  }
  return keys;
}

const card = (page: Page, name: string) =>
  page.getByRole("region", { name, exact: true });

test("Home shows what needs the viewer, and leads there", async ({
  page,
  context,
}) => {
  const linkName = await newWorkspace(page);
  await createProject(page, linkName, "Attic", "ATTIC");
  await createProject(page, linkName, "Planting", "PLANT");
  await addTasks(page, linkName, "ATTIC", [
    { title: "Sort the boxes", dueDate: "2020-01-01" },
  ]);
  const [, , , trashed] = await addTasks(page, linkName, "PLANT", [
    { title: "Order seeds", dueDate: "2020-03-05" },
    { title: "Dig the beds", dueDate: "2020-02-29", status: "In Progress" },
    { title: "Already done", dueDate: "2020-01-05", status: "Done" },
    { title: "In the Trash", dueDate: "2020-01-06" },
    { title: "Not mine", dueDate: "2020-01-07", isMine: false },
    { title: "Whenever" },
    { title: "Sixth", dueDate: day(6) },
    { title: "Fourth", dueDate: day(4) },
    { title: "Fifth", dueDate: day(5) },
    { title: "Third", dueDate: day(3) },
    { title: "Today's", dueDate: day(0) },
  ]);
  const api = `/api/workspaces/${linkName}`;
  await page.request.delete(`${api}/tasks/${trashed}`);
  await page.request.patch(`${api}/projects/ATTIC`, {
    data: { isArchived: true },
  });

  // It's the first link in the sidebar.
  const first = page.getByRole("navigation").getByRole("link").first();
  await expect(first).toHaveText("Home");
  await first.click();
  await expect(page).toHaveURL(`/${linkName}`);
  await expect(page).toHaveTitle("Home · Garden Club · Synz Hub");
  await expect(first).toHaveAttribute("aria-current", "page");
  await expect(
    page.getByRole("heading", { name: "Home", level: 1 }),
  ).toBeVisible();

  await expect(card(page, "Overdue")).toContainText("2");
  await expect(card(page, "Overdue")).toContainText("Since Feb 29, 2020");
  const open = card(page, "Open Tasks");
  await expect(open).toContainText("8");
  await expect(open.getByRole("listitem")).toContainText([
    "Today's",
    "Third",
    "Fourth",
    "Fifth",
    "Sixth",
  ]);
  await expect(open.getByRole("listitem")).toHaveCount(5);

  const categories = card(page, "Tasks by Status Category");
  await expect(categories.getByRole("listitem")).toHaveText([
    "Not started8",
    "Active1",
    "Done1",
    "Canceled0",
  ]);
  await expect(categories.getByRole("link")).toHaveCount(0);
  const projects = card(page, "Projects").getByRole("link");
  await expect(projects).toHaveText(["Planting10% done"]);

  // Each leads to what it's about.
  await projects.click();
  await expect(page).toHaveURL(`/${linkName}/projects/PLANT`);
  await first.click();
  await open.getByRole("link", { name: "Third" }).click();
  await expect(page).toHaveURL(`/${linkName}/PLANT-10`);
  await first.click();
  // Beside the Tasks, which have links of their own.
  await open
    .getByRole("link", { name: "Open Tasks" })
    .click({ position: { x: 24, y: 24 } });
  await expect(page).toHaveURL(`/${linkName}/my-tasks`);
  await first.click();
  await card(page, "Overdue").getByRole("link").click();
  await expect(page).toHaveURL(`/${linkName}/my-tasks?due=overdue`);
  await expect(
    page.getByRole("list", { name: "My Tasks" }).getByRole("listitem"),
  ).toHaveCount(2);

  // It stays up to date with what happens elsewhere.
  await first.click();
  const other = await context.newPage();
  for (const key of ["PLANT-1", "PLANT-2"]) {
    await other.request.patch(`${api}/tasks/${key}`, {
      data: { dueDate: null },
    });
  }
  await expect(card(page, "Overdue")).toContainText(
    "None of your Tasks are Overdue",
    SOON,
  );
  await expect(card(page, "Overdue").getByRole("link")).toHaveCount(0);
});

test("without Projects, Home only invites to create the first", async ({
  page,
}) => {
  const linkName = await newWorkspace(page);
  const home = page.locator("#page");
  const isInviting = async () => {
    await expect(home.getByRole("region")).toHaveCount(1);
    await expect(
      card(page, "Create the first Project").getByRole("link", {
        name: "New Project",
      }),
    ).toHaveAttribute("href", `/${linkName}/projects/new`);
  };
  await isInviting();

  // With only Archived ones, it's the same.
  await createProject(page, linkName, "Attic", "ATTIC");
  await page.request.patch(`/api/workspaces/${linkName}/projects/ATTIC`, {
    data: { isArchived: true },
  });
  await page.goto(`/${linkName}`);
  await isInviting();
});

test("Overdue follows the viewer's day, and nothing jumps once it's known", async ({
  page,
  browser,
}) => {
  const linkName = await newWorkspace(page);
  await createProject(page, linkName, "Planting", "PLANT");
  // When it's this day in the west, the east is always past it.
  const WEST = "Pacific/Pago_Pago";
  const EAST = "Pacific/Kiritimati";
  await addTasks(page, linkName, "PLANT", [
    { title: "Water", dueDate: day(0, WEST) },
    { title: "Dig", dueDate: "2020-02-29" },
    { title: "Whenever" },
  ]);

  const storageState = await page.context().storageState();
  for (const [timezoneId, overdue, next] of [
    [WEST, "1", ["Water", "Whenever"]],
    [EAST, "2", ["Whenever"]],
  ] as const) {
    for (const viewport of [
      { width: 1280, height: 800 },
      { width: 375, height: 812 },
    ]) {
      const context = await browser.newContext({
        storageState,
        timezoneId,
        viewport,
      });
      const there = await context.newPage();
      const boxes = async () => {
        await expect(there.locator("#page").getByRole("region")).toHaveCount(4);
        await there.evaluate(() => document.fonts.ready);
        await settle(there);
        return Promise.all(
          ["Overdue", "Open Tasks", "Tasks by Status Category", "Projects"].map(
            (name) => card(there, name).boundingBox(),
          ),
        );
      };

      // As the server sent it, before React runs.
      await there.route("**/*.js", (route) => route.abort());
      await there.goto(`/${linkName}`);
      const before = await boxes();
      await expect(card(there, "Open Tasks").getByRole("listitem")).toHaveCount(
        0,
      );
      await there.unroute("**/*.js");
      await there.goto(`/${linkName}`);
      await expect(card(there, "Overdue")).toContainText(overdue);
      await expect(
        card(there, "Open Tasks").getByRole("listitem"),
      ).toContainText([...next]);
      expect(await boxes()).toEqual(before);
      await context.close();
    }
  }
});

const CARDS = [
  "Overdue",
  "Open Tasks",
  "Tasks by Status Category",
  "Projects",
];

/** Notes at every frame, from the first, which of Home's cards are half there. */
const watchCards = (page: Page) =>
  page.addInitScript(() => {
    const entered = new Set<string>();
    Object.assign(window, { entered });
    const look = () => {
      for (const card of document.querySelectorAll("#page section")) {
        if (!card.checkVisibility()) continue;
        if (Number(getComputedStyle(card).opacity) < 1) {
          entered.add(card.querySelector("h2")!.textContent);
        }
      }
      requestAnimationFrame(look);
    };
    look();
  });
/** Which cards made an entrance since this was last asked. */
const entered = async (page: Page) => {
  await expect(card(page, "Projects")).toBeVisible();
  await settle(page);
  return page.evaluate(() => {
    const { entered } = window as unknown as { entered: Set<string> };
    const names = [...entered];
    entered.clear();
    return names;
  });
};

test("Home makes an entrance once, the first time it opens", async ({
  page,
  context,
}) => {
  const linkName = await newWorkspace(page);
  await createProject(page, linkName, "Planting", "PLANT");
  await addTasks(page, linkName, "PLANT", [
    { title: "Dig", dueDate: "2020-02-29" },
    { title: "Water" },
  ]);
  const goTo = async (name: string) => {
    await page
      .getByRole("navigation")
      .getByRole("link", { name, exact: true })
      .click();
    await expect(page.getByRole("heading", { name, level: 1 })).toBeVisible();
  };

  await watchCards(page);
  await page.goto(`/${linkName}`);
  expect(await entered(page)).toEqual(CARDS);

  // Not when something changes, nor on coming back.
  const other = await context.newPage();
  await addTasks(other, linkName, "PLANT", [
    { title: "Sow", dueDate: "2020-01-31" },
  ]);
  await expect(card(page, "Overdue")).toContainText("Since Jan 31, 2020", SOON);
  expect(await entered(page)).toEqual([]);
  await goTo("My Tasks");
  await goTo("Home");
  expect(await entered(page)).toEqual([]);
  // More pages than are kept, so that Home is made anew.
  for (const name of ["Inbox", "My Tasks", "Members", "Planting", "Home"]) {
    await goTo(name);
  }
  expect(await entered(page)).toEqual([]);

  // Leaving in the middle of it counts as well.
  await page.reload();
  await expect(card(page, "Projects")).toBeVisible();
  await page.evaluate(() => {
    for (const animation of document.getAnimations()) {
      animation.playbackRate = 0.05;
    }
  });
  await goTo("Inbox");
  await page.evaluate(() =>
    (window as unknown as { entered: Set<string> }).entered.clear(),
  );
  await goTo("Home");
  expect(await entered(page)).toEqual([]);

  // When another page is the first, it's still to come.
  await page.goto(`/${linkName}/my-tasks`);
  await goTo("Home");
  expect(await entered(page)).toEqual(CARDS);

  // It simply appears for those who asked their device for less motion.
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.reload();
  expect(await entered(page)).toEqual([]);
});

test("Home can be read and used while it makes its entrance", async ({
  page,
}) => {
  const linkName = await newWorkspace(page);
  await createProject(page, linkName, "Planting", "PLANT");
  await addTasks(page, linkName, "PLANT", [
    ...Array.from({ length: 11 }, (_, nth) => ({
      title: `Late ${nth}`,
      dueDate: "2020-02-29",
    })),
    { title: "Dug", status: "Done" },
  ]);
  // Everything stays as it is 100 ms after it began.
  await page.addInitScript(() => {
    const hold = () => {
      for (const animation of document.getAnimations()) {
        const { target } = animation.effect as KeyframeEffect;
        if (!target?.closest("#page")) continue;
        animation.pause();
        animation.currentTime = 100;
      }
      requestAnimationFrame(hold);
    };
    hold();
  });

  for (const [name, link, address] of [
    ["Overdue", "Overdue", "my-tasks?due=overdue"],
    ["Open Tasks", "Open Tasks", "my-tasks"],
    ["Projects", /Planting/, "projects/PLANT"],
  ] as const) {
    await page.goto(`/${linkName}`);
    await expect(card(page, "Overdue")).toMatchAriaSnapshot(`
      - region "Overdue":
        - heading "Overdue" [level=2]
        - paragraph: "11"
    `);
    await expect(
      card(page, "Tasks by Status Category").getByRole("list"),
    ).toMatchAriaSnapshot(`
      - list:
        - listitem: Not started 11
        - listitem: Active 0
        - listitem: Done 1
        - listitem: Canceled 0
    `);
    await expect(card(page, "Projects").getByRole("progressbar")).toHaveAttribute(
      "aria-valuenow",
      "8",
    );
    expect(
      await card(page, "Projects").evaluate((card) =>
        Number(getComputedStyle(card).opacity),
      ),
    ).toBeLessThan(1);
    await card(page, name).getByRole("link", { name: link }).click();
    await expect(page).toHaveURL(`/${linkName}/${address}`);
  }
});
