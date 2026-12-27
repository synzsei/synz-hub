import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";

import {
  expect,
  type Locator,
  type Page,
  test as base,
} from "@playwright/test";

import { outbox } from "../playwright.config";
import { answerFromGoogle, type GoogleProfile } from "../tests/fake-google";

/** Each test gets its own IP address, so sign-in limits don't add up across tests. */
export const test = base.extend({
  extraHTTPHeaders: async ({}, provide) => {
    const part = () => Math.floor(Math.random() * 254) + 1;
    await provide({ "x-forwarded-for": `10.${part()}.${part()}.${part()}` });
  },
});

export { expect };

export const newEmail = () => `${randomUUID()}@example.com`;

/** Waits for the nth email to an address, then returns the link in it. */
export async function linkFromEmail(to: string, nth = 1): Promise<string> {
  let link: string | undefined;
  await expect
    .poll(async () => {
      const emails = (await readFile(outbox, "utf8"))
        .split("\n")
        .filter(Boolean)
        .map((line) => JSON.parse(line) as { to: string; text: string })
        .filter((email) => email.to === to);
      link = emails[nth - 1]?.text.match(
        /https?:\S+\/(?:api|invitation)\/\S+/,
      )?.[0];
      return link;
    })
    .toBeTruthy();
  return link!;
}

/**
 * A field on the page you see. Next.js keeps earlier pages, but hidden. The menu
 * of a field has the same label. What is still fading away can't be used any
 * more, which `inert` says.
 */
export const field = (page: Page, label: string) =>
  page
    .getByLabel(label, { exact: true })
    .and(page.locator(":not([role=menu], [inert], [inert] *)"))
    .filter({ visible: true });

/** Chooses from the menu of a field that's saved at once. */
export async function choose(page: Page, label: string, option: string) {
  await field(page, label).click();
  await page.getByRole("menuitemradio", { name: option, exact: true }).click();
}

export async function signUp(page: Page, email: string, password: string) {
  await field(page, "Name").fill("Dana Test");
  await field(page, "Email").fill(email);
  await field(page, "Password").fill(password);
  await page.getByRole("button", { name: "Sign up" }).click();
  await expect(
    page.getByRole("heading", { name: "Check your email" }),
  ).toBeVisible();
}

export async function signIn(page: Page, email: string, password: string) {
  await field(page, "Email").fill(email);
  await field(page, "Password").fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
}

/** Stands in for Google's own page, which signs in or cancels right away. */
export async function googleAnswers(
  page: Page,
  answer: GoogleProfile | "cancel",
) {
  await page.route("https://accounts.google.com/**", async (route) => {
    const location = answerFromGoogle(route.request().url(), answer);
    await route.fulfill({ status: 302, headers: { location } });
  });
}

export const newLinkName = () => `w-${randomUUID().slice(0, 8)}`;

/** Signs up someone new and creates their first Workspace. */
export async function newWorkspace(page: Page, name = "Garden Club") {
  const email = newEmail();
  const linkName = newLinkName();
  await page.goto("/sign-up");
  await signUp(page, email, "correct-horse");
  await page.goto(await linkFromEmail(email));
  await createWorkspace(page, name, linkName);
  return linkName;
}

/** Creates a Project from anywhere in a Workspace, and opens it. */
export async function createProject(
  page: Page,
  linkName: string,
  name: string,
  prefix: string,
) {
  await page.goto(`/${linkName}/projects/new`);
  await field(page, "Name").fill(name);
  await field(page, "Prefix").fill(prefix);
  await page.getByRole("button", { name: "Create Project" }).click();
  await expect(page).toHaveURL(`/${linkName}/projects/${prefix}`);
  await expect(page.getByRole("heading", { name })).toBeVisible();
}

/** Adds Tasks with the form of the Project that's open. */
export async function addTasks(page: Page, ...titles: string[]) {
  for (const title of titles) {
    await field(page, "New Task").fill(title);
    await page.getByRole("button", { name: "Add Task" }).click();
    await expect(field(page, "New Task")).toHaveValue("");
  }
}

/** Saves Tasks without the form, and returns their keys. */
export async function saveTasks(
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
  const list = await page.request.get(`${api}/projects/${prefix}/tasks`);
  const { members, statuses } = await list.json();
  // One after another, so that their keys follow each other too.
  const keys: string[] = [];
  for (const { title } of tasks) {
    const created = await page.request.post(`${api}/projects/${prefix}/tasks`, {
      data: { title },
    });
    keys.push((await created.json()).key);
  }
  const fillIn = async (
    key: string,
    { dueDate, status, isMine }: (typeof tasks)[number],
  ) => {
    const data = {
      ...(isMine && { assigneeId: members[0].userId }),
      ...(dueDate && { dueDate }),
      ...(status && {
        statusId: statuses.find(({ name }: { name: string }) => name === status)
          .id,
      }),
    };
    if (Object.keys(data).length === 0) return;
    const saved = await page.request.patch(`${api}/tasks/${key}`, { data });
    expect(saved.ok()).toBe(true);
  };
  await Promise.all(tasks.map((task, i) => fillIn(keys[i], task)));
  return keys;
}

/** A column of the board, or a Status of the list, and the Tasks in it. */
export const column = (page: Page, name: string) =>
  page.getByRole("region", { name: new RegExp(`^${name} `) });
export const cards = (page: Page, name: string) =>
  column(page, name).getByRole("listitem").getByRole("link");

/** Fills in the form that creates a Workspace. */
export async function createWorkspace(
  page: Page,
  name: string,
  linkName: string,
) {
  await field(page, "Name").fill(name);
  await field(page, "Link name").fill(linkName);
  await page.getByRole("button", { name: "Create Workspace" }).click();
  await expect(page).toHaveURL(`/${linkName}`);
  await expect(page.getByRole("heading", { name: "Home" })).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Switch Workspace" }),
  ).toContainText(name);
}

/**
 * Waits until nothing glides any more. One glide may take over from another.
 * Shapes breathe as long as they show, so it doesn't end before they're gone.
 */
export const settle = (page: Page) =>
  page.evaluate(async () => {
    for (;;) {
      const moving = document
        .getAnimations()
        .filter(({ playState }) => playState !== "finished");
      if (moving.length === 0) return;
      await Promise.allSettled(moving.map(({ finished }) => finished));
    }
  });

/**
 * Notes at every frame where a text can be seen, and how clearly. On the board,
 * that's from where the board starts, because a message can push it down.
 */
export const watch = (page: Page, text: string) =>
  page.evaluate((text) => {
    const seen = new Set<string>();
    Object.assign(window, { seen });
    const look = () => {
      // Something else is watched now.
      if ((window as unknown as { seen: unknown }).seen !== seen) return;
      const board = document.querySelector('[aria-label="Board"]');
      const from = board?.getBoundingClientRect() ?? { x: 0, y: -scrollY };
      for (const element of document.querySelectorAll("a, a span, p")) {
        if (element.textContent !== text) continue;
        if (!element.checkVisibility({ opacityProperty: true })) continue;
        const { x, y } = element.getBoundingClientRect();
        let opacity = 1;
        for (let e: Element | null = element; e; e = e.parentElement) {
          opacity *= Number(getComputedStyle(e).opacity);
        }
        const place = [x - from.x, y - from.y].map(Math.round);
        seen.add([...place, opacity.toFixed(1)].join());
      }
      requestAnimationFrame(look);
    };
    look();
  }, text);

/** All the ways it was seen in, once nothing moves any more. */
export async function placesSeen(page: Page) {
  await settle(page);
  return page.evaluate(() => [
    ...(window as unknown as { seen: Set<string> }).seen,
  ]);
}

/** Makes every page that's opened from now on arrive this much later. */
export async function slowDown(page: Page, time: number) {
  await page.route(/[?&]_rsc=/, async (route) => {
    const headers = route.request().headers();
    // What's loaded ahead isn't a page that someone opens.
    const isAhead = Object.keys(headers).some((name) =>
      /^next-router-(segment-)?prefetch$/.test(name),
    );
    if (!isAhead) await new Promise((done) => setTimeout(done, time));
    // Next.js no longer wants a page once someone goes to another.
    await route.continue().catch(() => {});
  });
}

/** Makes everything that moves take this long. */
export const setMotion = (page: Page, time: string) =>
  page.evaluate(
    (time) => document.documentElement.style.setProperty("--motion", time),
    time,
  );

/** The backgrounds of what's chosen in a group, and of what's under the mouse. */
export const chosen = (group: Page | Locator) =>
  group.locator('[data-slot="glide-chosen"]');
export const pointed = (group: Page | Locator) =>
  group.locator('[data-slot="glide-pointed"]');

/** Waits until a background lies exactly behind this, and nowhere else. */
export async function expectBehind(background: Locator, item: Locator) {
  await expect(async () => {
    expect(await background.count()).toBe(1);
    const [actual, wanted] = [
      await background.boundingBox(),
      await item.boundingBox(),
    ];
    for (const side of ["x", "y", "width", "height"] as const) {
      expect(actual![side]).toBeCloseTo(wanted![side], 0);
    }
  }).toPass({ timeout: 10_000 });
}

/** Keeps React from starting, until what this returns is called. */
export async function holdStart(page: Page) {
  let start = () => {};
  const started = new Promise<void>((done) => (start = done));
  await page.route("**/*.js", async (route) => {
    await started;
    await route.continue();
  });
  return () => start();
}
