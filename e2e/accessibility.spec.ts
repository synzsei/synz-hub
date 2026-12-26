import { AxeBuilder } from "@axe-core/playwright";
import type { Page } from "@playwright/test";

import {
  choose,
  createProject,
  createWorkspace,
  expect,
  field,
  newLinkName,
  newWorkspace,
  pointed,
  test,
} from "./fixtures";

const COMPUTER = { width: 1280, height: 800 };
const PHONE = { width: 375, height: 812 };

/** Words that can't be broken, as wide as anyone may write them. */
const LONG = "Rhododendron".repeat(8);

/** Serious problems on the page, each with where it is. */
async function problems(page: Page): Promise<string[]> {
  const { violations } = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
    .analyze();
  return violations
    .filter(({ impact }) => impact === "serious" || impact === "critical")
    .flatMap(({ id, nodes }) =>
      nodes.map(({ html }) => `${id}: ${html.slice(0, 200)}`),
    );
}

/** What sticks out of the screen, if the page scrolls sideways. */
const tooWide = (page: Page) =>
  page.evaluate(() => {
    const { scrollWidth, clientWidth } = document.documentElement;
    if (scrollWidth <= clientWidth) return [];
    const parts = [...document.body.querySelectorAll("*")]
      .filter(
        (element) =>
          // What's around it is too wide only because of it.
          element.childElementCount === 0 &&
          element.getBoundingClientRect().left + element.scrollWidth >
            clientWidth + 1 &&
          !element.closest(
            '[aria-label="Board"], .markdown pre, .markdown table',
          ),
      )
      .map((element) => element.outerHTML.slice(0, 160));
    return [`${scrollWidth} pixels wide`, ...parts];
  });

/**
 * Goes through the page with Tab. Resolves to what never got focus, and to what
 * got it without looking any different.
 */
async function keyboardGaps(page: Page): Promise<string[]> {
  await page.evaluate(() => {
    const reach = [
      ...document.querySelectorAll<HTMLElement>(
        "a[href], button, input, select, textarea, summary",
      ),
    ].filter(
      (element) =>
        element.checkVisibility({ visibilityProperty: true }) &&
        element.tabIndex >= 0 &&
        // The arrow keys choose among radio buttons.
        !element.matches(":disabled, [type=radio]:not(:checked)") &&
        // An example that always looks as if it had focus.
        !element.matches("[data-shown=focus]"),
    );
    // Some controls lie invisibly over what they look like.
    const look = (element: Element) =>
      [element, element.parentElement!]
        .map((part) => getComputedStyle(part))
        .map(({ outlineStyle, outlineWidth, boxShadow, borderColor }) =>
          [outlineStyle, outlineWidth, boxShadow, borderColor].join(),
        )
        .join();
    (document.activeElement as HTMLElement | null)?.blur();
    const before = new Map(reach.map((element) => [element, look(element)]));
    Object.assign(window, { before, look, seen: new Set() });
  });
  const total = await page.evaluate(
    () => (window as unknown as { before: Map<Element, string> }).before.size,
  );
  const gaps = new Set<string>();
  // Some more, because a date has three parts.
  for (let i = 0; i < total + 10; i++) {
    await page.keyboard.press("Tab");
    // Rings appear gradually.
    await page.waitForTimeout(20);
    const invisible = await page.evaluate(async () => {
      const { before, look, seen } = window as unknown as {
        before: Map<Element, string>;
        look: (element: Element) => string;
        seen: Set<Element>;
      };
      const element = document.activeElement;
      if (!element || !before.has(element)) return;
      seen.add(element);
      await Promise.allSettled(
        element.getAnimations().map(({ finished }) => finished),
      );
      if (look(element) === before.get(element)) {
        return element.outerHTML.slice(0, 160);
      }
    });
    if (invisible) gaps.add(`no visible focus: ${invisible}`);
  }
  const missed = await page.evaluate(() => {
    const { before, seen } = window as unknown as {
      before: Map<Element, string>;
      seen: Set<Element>;
    };
    return [...before.keys()]
      .filter((element) => !seen.has(element) && element.isConnected)
      .map((element) => element.outerHTML.slice(0, 160));
  });
  return [...gaps, ...missed.map((html) => `not reached: ${html}`)];
}

/**
 * Notes at every frame which backgrounds are between items, which menus are
 * smaller than they become, and what is half faded, also of pages and of the
 * shapes of those that load. And whatever else the browser moves by itself.
 */
const watchMotion = (page: Page) =>
  page.evaluate(() => {
    const moved: string[] = [];
    Object.assign(window, { moved });
    const place = (element: Element) => {
      const { x, y, width, height } = element.getBoundingClientRect();
      return [x, y, width, height].map(Math.round).join();
    };
    const look = () => {
      for (const part of document.querySelectorAll(
        '[data-slot^="glide-"], [data-slot="growing-surface"]',
      )) {
        const whole = part.parentElement!;
        const isMenu = part.matches('[data-slot="growing-surface"]');
        const opacity = Number(getComputedStyle(isMenu ? whole : part).opacity);
        // One that can't be seen yet, or any more.
        if (opacity < 0.01) continue;
        if (opacity < 1 || place(part) !== place(whole)) {
          const name = isMenu ? whole.role : whole.textContent;
          moved.push(`${name}: ${place(part)} at ${opacity}`);
        }
      }
      for (const part of document.querySelectorAll(
        '[data-slot="page"], [data-slot="shape"]',
      )) {
        const opacity = Number(getComputedStyle(part).opacity);
        if (opacity < 1) {
          moved.push(`${part.getAttribute("data-slot")}: at ${opacity}`);
        }
      }
      for (const { effect, playState } of document.getAnimations()) {
        const { endTime } = effect!.getComputedTiming();
        if (playState !== "running" || !endTime) continue;
        const part = (effect as KeyframeEffect).target!;
        const name = part.closest("[data-entrance]")
          ? "entrance"
          : (part.getAttribute("data-glides") ??
            part.getAttribute("data-slot"));
        moved.push(`${name} is moving`);
      }
      requestAnimationFrame(look);
    };
    look();
  });
const whatMoved = (page: Page) =>
  page.evaluate(() => (window as unknown as { moved: string[] }).moved);

/** Keeps a picture of the page, to look at after a run on GitHub. */
const keepPicture = (page: Page, screen: string, how: string) =>
  page.screenshot({
    path: `test-results/pictures/${screen.replace(/\W+/g, "-")} ${how}.png`,
  });

/** Checks the page as it is now. All screens are checked before the test fails. */
async function check(page: Page, screen: string) {
  await expect(
    page.getByText("Loading…").filter({ visible: true }),
  ).toHaveCount(0);
  await checkLooks(page, screen);
}

/**
 * Waits until colors are what they become, and menus have appeared. A change
 * that is cut short is over too. The shapes of a page never stop.
 */
const settle = (page: Page) =>
  page.evaluate(() =>
    Promise.allSettled(
      document
        .getAnimations()
        .filter(
          ({ effect }) => effect?.getComputedTiming().iterations !== Infinity,
        )
        .map(({ finished }) => finished),
    ),
  );

async function checkLooks(page: Page, screen: string) {
  await page.setViewportSize(PHONE);
  expect
    .soft(await tooWide(page), `${screen}: too wide for a phone`)
    .toEqual([]);
  for (const [device, size] of [
    ["phone", PHONE],
    ["computer", COMPUTER],
  ] as const) {
    await page.setViewportSize(size);
    for (const colorScheme of ["dark", "light"] as const) {
      await page.emulateMedia({ colorScheme });
      await settle(page);
      const how = `${device} ${colorScheme}`;
      expect.soft(await problems(page), `${screen}: ${how}`).toEqual([]);
      await keepPicture(page, screen, how);
    }
  }
}

async function checkWithKeyboard(page: Page, screen: string) {
  await check(page, screen);
  expect.soft(await keyboardGaps(page), `${screen}: by keyboard`).toEqual([]);
}

test("the pages before signing in are accessible and fit a phone", async ({
  page,
}) => {
  for (const path of [
    "/sign-in",
    "/sign-in?error=access_denied",
    "/sign-up",
    "/forgot-password",
    "/reset-password",
    "/check-email",
    "/verify-email",
    "/verify-email?error=invalid_token",
    "/invitation/someone",
    "/no-such-page/at-all",
  ]) {
    await page.goto(path);
    await checkWithKeyboard(page, path);
  }
});

test("all screens of a Workspace are accessible and fit a phone", async ({
  page,
}) => {
  test.setTimeout(480_000);
  const linkName = await newWorkspace(page, "Garden Club");
  const screens = [
    "",
    "/projects/new",
    "/my-tasks",
    "/inbox",
    "/members",
    "/settings",
    "/archived",
    "/trash",
  ];
  // First without anything in it.
  for (const path of screens) {
    await page.goto(`/${linkName}${path}`);
    await check(page, `empty ${path || "home"}`);
  }

  await createProject(page, linkName, LONG.slice(0, 60), "PLANT");
  await check(page, "empty Project");
  for (const title of ["Dig the beds", LONG, "Old Task"]) {
    await field(page, "New Task").fill(title);
    await page.getByRole("button", { name: "Add Task" }).click();
    await expect(field(page, "New Task")).toHaveValue("");
  }
  await checkWithKeyboard(page, "board");
  await page.getByRole("button", { name: "List" }).click();
  await checkWithKeyboard(page, "list");

  // A Task with everything that can be wide.
  await page.goto(`/${linkName}/PLANT-2`);
  await choose(page, "Assignee", "Dana Test");
  await choose(page, "Priority", "Urgent");
  await field(page, "Due Date").fill("2020-02-29");
  await page.getByRole("button", { name: "Edit description" }).click();
  await field(page, "Description").fill(
    `# Plan\n\n${LONG}\n\n\`\`\`\n${LONG} ${LONG}\n\`\`\`\n\n| ${LONG} | b |\n| - | - |\n| 1 | 2 |\n\n- [x] done\n\n[${LONG}](https://example.com)`,
  );
  await page.getByRole("button", { name: "Save description" }).click();
  await expect(page.getByRole("heading", { name: "Plan" })).toBeVisible();
  await field(page, "New Comment").fill(LONG);
  await page.getByRole("button", { name: "Comment", exact: true }).click();
  // After the fields and the description, because changes are saved in order.
  await expect(field(page, "New Comment")).toHaveValue("", { timeout: 30_000 });
  await checkWithKeyboard(page, "Task");

  // And one that's due today, to see with it on the board and in lists.
  await page.goto(`/${linkName}/PLANT-1`);
  const saved = page.waitForResponse((answer) =>
    (answer.request().postData() ?? "").includes("dueDate"),
  );
  await choose(page, "Assignee", "Dana Test");
  await field(page, "Due Date").fill(
    await page.evaluate(() => new Date().toLocaleDateString("sv")),
  );
  await saved;
  await page.goto(`/${linkName}/projects/PLANT`);
  await check(page, "list with Due Dates");
  await page.getByRole("button", { name: "Board" }).click();
  await check(page, "board with Due Dates");

  await page.goto(`/${linkName}/PLANT-3`);
  await page.getByRole("button", { name: "Move to Trash" }).click();
  await expect(page).toHaveURL(`/${linkName}/projects/PLANT`);

  for (const path of [...screens, "/projects/PLANT/settings"]) {
    await page.goto(`/${linkName}${path}`);
    await checkWithKeyboard(page, path || "home");
  }

  await page.goto(`/${linkName}/projects/PLANT/settings`);
  await page.getByRole("button", { name: "Move Project to Trash" }).click();
  await expect(page.getByRole("alertdialog")).toBeVisible();
  await check(page, "asking to confirm");
  await page.keyboard.press("Escape");

  await page.goto(`/${linkName}`);
  await page.getByRole("button", { name: "Search" }).click();
  await field(page, "Search").fill("Rhodo");
  await expect(
    page.getByRole("listbox").getByRole("option").first(),
  ).toBeVisible();
  await check(page, "search");
  await page.keyboard.press("Escape");

  await page.setViewportSize(PHONE);
  await page.getByRole("button", { name: "Menu" }).click();
  await expect(page.getByRole("dialog", { name: "Menu" })).toBeVisible();
  await settle(page);
  expect.soft(await tooWide(page), "menu: too wide for a phone").toEqual([]);
  for (const colorScheme of ["dark", "light"] as const) {
    await page.emulateMedia({ colorScheme });
    await settle(page);
    const how = `phone ${colorScheme}`;
    expect.soft(await problems(page), `menu: ${how}`).toEqual([]);
    await keepPicture(page, "menu of a Workspace", how);
  }
  await page.setViewportSize(COMPUTER);

  // With two Workspaces, the first page lets someone choose.
  await page.goto("/new-workspace");
  await checkWithKeyboard(page, "/new-workspace");
  await createWorkspace(page, LONG.slice(0, 50), newLinkName());
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: "Your Workspaces" }),
  ).toBeVisible();
  await checkWithKeyboard(page, "choosing a Workspace");
  for (const path of [
    "/account",
    "/invitation/someone",
    `/${linkName}/PLANT-99`,
  ]) {
    await page.goto(path);
    await checkWithKeyboard(page, path);
  }
});

test("all components are accessible in all their states", async ({ page }) => {
  await newWorkspace(page);
  await page.goto("/docs/components");
  await page.getByRole("button", { name: "Save and fail" }).click();
  await expect(page.getByText("That name is taken.")).toBeVisible();
  await checkLooks(page, "components");
  expect.soft(await keyboardGaps(page), "by keyboard").toEqual([]);
  await page.screenshot({
    path: "test-results/pictures/components whole.png",
    fullPage: true,
  });

  await page.getByRole("button", { name: "Several" }).click();
  await expect(page.getByRole("menu")).toBeVisible();
  await checkLooks(page, "menu");
});

test("choose dark or light, whatever the device uses", async ({ page }) => {
  const background = () =>
    page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  const LIGHT = "rgb(236, 236, 240)";
  const DARK = "rgb(11, 11, 12)";
  const chooseTheme = async (theme: string) => {
    await page.getByRole("button", { name: "Light or dark" }).click();
    await page.getByRole("menuitemradio", { name: theme }).click();
  };

  await page.goto("/sign-in");
  expect(await background()).toBe(LIGHT);
  await page.emulateMedia({ colorScheme: "dark" });
  expect(await background()).toBe(DARK);

  await chooseTheme("Light");
  await expect.poll(background).toBe(LIGHT);
  // Also before React runs, or the page would flash.
  await page.route("**/*.js", (route) => route.abort());
  await page.goto("/sign-up");
  expect(await background()).toBe(LIGHT);
  await page.unroute("**/*.js");

  await page.goto("/sign-in");
  await chooseTheme("Same as device");
  await expect.poll(background).toBe(DARK);
});

test("nothing moves for those who asked their device for less", async ({
  page,
}) => {
  const speed = () =>
    page
      .getByRole("button", { name: "Sign in" })
      .evaluate((button) => getComputedStyle(button).transitionDuration);
  await page.goto("/sign-in");
  expect(await speed()).toBe("0.25s");
  await page.emulateMedia({ reducedMotion: "reduce" });
  expect(await speed()).toBe("0s");

  // Backgrounds are only ever behind an item, and menus as large as they get.
  const linkName = await newWorkspace(page);
  await createProject(page, linkName, "Planting", "PLANT");
  await field(page, "New Task").fill("Plant beds");
  await page.getByRole("button", { name: "Add Task" }).click();
  await expect(page.getByRole("link", { name: "Plant beds" })).toBeVisible();
  await watchMotion(page);
  const task = page.locator("#page").getByRole("link", { name: "Plant beds" });
  /**
   * Has backgrounds glide in the page, a menu, search and the sidebar, moves a
   * Task on the board, opens it, and goes to other pages, of which Home is new.
   */
  const glideAround = async () => {
    for (const name of ["List", "Board", "List"]) {
      await page.getByRole("button", { name, exact: true }).click();
    }
    await page.getByRole("listitem").filter({ hasText: "Plant beds" }).hover();
    await page.getByRole("button", { name: "Priority" }).click();
    for (const name of ["Urgent", "Low"]) {
      await page.getByRole("menuitemcheckbox", { name }).hover();
    }
    await page.keyboard.press("ArrowUp");
    await page.keyboard.press("Escape");
    await expect(page.getByRole("menu")).toHaveCount(0);
    await page.getByRole("button", { name: "Search" }).click();
    await field(page, "Search").fill("plant");
    const results = page.getByRole("listbox").getByRole("option");
    await expect(results).toHaveCount(2);
    // The first one's background has to be there to glide from it.
    await expect(pointed(results.first())).toHaveCSS("opacity", "1");
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await page.getByRole("button", { name: "Board", exact: true }).click();
    for (const status of ["Done", "Todo"]) {
      await page.getByRole("button", { name: "Move PLANT-1 to" }).click();
      await page.getByRole("menuitemradio", { name: status }).click();
      await expect(
        page.getByRole("region", { name: `${status} 1` }).getByRole("listitem"),
      ).toBeVisible();
      await expect(page.getByRole("menu")).toHaveCount(0);
    }
    await task.click();
    await expect(
      page.getByRole("heading", { name: "Plant beds", level: 1 }),
    ).toBeVisible();
    await page
      .locator("#page")
      .getByRole("link", { name: "Planting", exact: true })
      .click();
    await expect(task).toBeVisible();
    for (const name of ["Home", "Members", "My Tasks", "Planting"]) {
      await page
        .getByRole("navigation")
        .getByRole("link", { name, exact: true })
        .click();
      await expect(page.getByRole("heading", { name, level: 1 })).toBeVisible();
    }
    await page.getByRole("heading", { level: 1 }).hover();
    await expect(pointed(page)).toHaveCount(0);
  };
  await glideAround();
  expect(await whatMoved(page)).toEqual([]);

  // The same does show something when motion is welcome.
  await page.emulateMedia({ reducedMotion: "no-preference" });
  // Home makes its entrance only once.
  await page.reload();
  await watchMotion(page);
  await glideAround();
  const moved = (await whatMoved(page)).join("\n");
  for (const item of [
    "List",
    "Plant beds",
    "Low",
    "PlantingProject",
    "Members",
    "menu:",
    "dialog:",
    "page:",
    "shape:",
    "PLANT-1 is",
    "growing-card is",
    "entrance is",
  ]) {
    expect(moved).toContain(item);
  }
});

test("plan and finish a Task with only the keyboard", async ({ page }) => {
  const linkName = await newWorkspace(page);
  await page.goto(`/${linkName}`);
  const press = async (...keys: string[]) => {
    for (const key of keys) await page.keyboard.press(key);
  };
  /** Presses Tab until this has focus. */
  const tabTo = async (role: "button" | "link" | "textbox", name: string) => {
    const target = page
      .getByRole(role, { name, exact: true })
      .filter({ visible: true });
    // An empty Workspace has two links to a new Project.
    await expect(target.first()).toBeVisible();
    for (let i = 0; i < 60; i++) {
      await press("Tab");
      if (
        await target.evaluateAll((all) =>
          all.includes(document.activeElement as HTMLElement),
        )
      )
        return;
    }
    throw new Error(`Tab never reached ${name}.`);
  };

  // The link comes first, and passes the menu.
  await press("Tab");
  await expect(
    page.getByRole("link", { name: "Skip to the page" }),
  ).toBeFocused();

  await tabTo("link", "New Project");
  await press("Enter");
  await expect(page).toHaveURL(`/${linkName}/projects/new`);
  await tabTo("textbox", "Name");
  await page.keyboard.type("Planting");
  await tabTo("textbox", "Prefix");
  await press("ControlOrMeta+a");
  await page.keyboard.type("PLANT");
  await press("Enter");
  await expect(page).toHaveURL(`/${linkName}/projects/PLANT`);

  await tabTo("textbox", "New Task");
  await page.keyboard.type("Dig the beds");
  await press("Enter");
  await tabTo("link", "Dig the beds");
  await press("Enter");
  await expect(page).toHaveURL(`/${linkName}/PLANT-1`);

  await tabTo("button", "Status Todo");
  await press("Enter");
  await expect(page.getByRole("menuitemradio", { name: "Todo" })).toBeFocused();
  await page.keyboard.type("Done");
  await press("Enter");
  await expect(page.getByRole("button", { name: "Status Done" })).toBeFocused();
  await tabTo("textbox", "New Comment");
  await page.keyboard.type("All dug.");
  await tabTo("button", "Comment");
  await press("Enter");
  await expect(page.getByRole("listitem").getByText("All dug.")).toBeVisible();

  await press("ControlOrMeta+k");
  await page.keyboard.type("dig");
  await expect(
    page.getByRole("listbox").getByRole("option").first(),
  ).toBeVisible();
  await press("ArrowDown", "Enter");
  await expect(page).toHaveURL(new RegExp(`/${linkName}/`));
});
