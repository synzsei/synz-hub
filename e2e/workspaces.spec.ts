import { randomUUID } from "node:crypto";

import type { Page } from "@playwright/test";

import { seedPassword } from "../src/server/db/seed";
import {
  expect,
  field,
  linkFromEmail,
  newEmail,
  signIn,
  signUp,
  test,
} from "./fixtures";

const newLinkName = () => `w-${randomUUID().slice(0, 8)}`;

async function createWorkspace(page: Page, name: string, linkName: string) {
  await field(page, "Name").fill(name);
  await field(page, "Link name").fill(linkName);
  await page.getByRole("button", { name: "Create Workspace" }).click();
  await expect(page).toHaveURL(`/${linkName}`);
  await expect(page.getByRole("heading", { name })).toBeVisible();
}

test("sign up, name a first Workspace, add another, switch and rename", async ({
  page,
}) => {
  const email = newEmail();
  await page.goto("/sign-up");
  await signUp(page, email, "correct-horse");
  await page.goto(await linkFromEmail(email));
  await expect(
    page.getByRole("heading", { name: "Name your first Workspace" }),
  ).toBeVisible();

  // The link name is suggested from the name.
  await field(page, "Name").fill("Dana's Café");
  await expect(field(page, "Link name")).toHaveValue("danas-cafe");

  // A page of the app and someone else's link name are both refused.
  await field(page, "Link name").fill("sign-in");
  await page.getByRole("button", { name: "Create Workspace" }).click();
  await expect(page.getByText("That link name is reserved")).toBeVisible();
  await field(page, "Link name").fill("acme-studio");
  await page.getByRole("button", { name: "Create Workspace" }).click();
  await expect(page.getByText("That link name is taken")).toBeVisible();

  const [first, second] = [newLinkName(), newLinkName()];
  await createWorkspace(page, "First Place", first);
  await page.goto("/");
  await expect(page).toHaveURL(`/${first}`);

  await page.getByRole("button", { name: "Switch Workspace" }).click();
  await page.getByRole("menuitem", { name: "Create a Workspace" }).click();
  await expect(
    page.getByRole("heading", { name: "Create a Workspace" }),
  ).toBeVisible();
  await expect(field(page, "Name")).toHaveValue("");
  await expect(field(page, "Link name")).toHaveValue("");
  await createWorkspace(page, "Second Place", second);

  await page.getByRole("button", { name: "Switch Workspace" }).click();
  await page.getByRole("menuitem", { name: "First Place" }).click();
  await expect(page).toHaveURL(`/${first}`);
  await expect(
    page.getByRole("heading", { name: "First Place" }),
  ).toBeVisible();

  await page.getByRole("link", { name: "Settings" }).click();
  await field(page, "Name").fill("Better Place");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByRole("status")).toContainText("saved");
  await expect(
    page.getByRole("button", { name: "Switch Workspace" }),
  ).toContainText("Better Place");
  await expect(page).toHaveURL(`/${first}/settings`);

  // Next.js keeps pages you leave, so the message must not still be there.
  await page.getByRole("link", { name: "Your account" }).click();
  await expect(
    page.getByRole("heading", { name: "Your account" }),
  ).toBeVisible();
  await page.goBack();
  await expect(page.getByRole("button", { name: "Save" })).toBeVisible();
  await expect(field(page, "Name")).toHaveValue("Better Place");
  await expect(page.getByText("The new name is saved")).toHaveCount(0);

  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: "Your Workspaces" }),
  ).toBeVisible();
  await expect(page.getByRole("listitem")).toHaveText([
    "Better Place",
    "Second Place",
  ]);
});

test("someone else's Workspace looks the same as one that doesn't exist", async ({
  page,
}) => {
  await page.goto("/sign-in");
  await signIn(page, "dana@example.com", seedPassword);
  await expect(page).toHaveURL("/acme-studio");

  const seen = [];
  for (const linkName of ["side-project", newLinkName()]) {
    for (const subpage of ["", "/members", "/settings"]) {
      await page.goto(`/${linkName}${subpage}`);
      await expect(
        page.getByRole("heading", { name: "Page not found" }),
      ).toBeVisible();
      await expect(page.getByRole("main")).toHaveCount(1);
      await expect(page).toHaveTitle("Page not found · Synz Hub");
    }
    const renamed = await page.request.patch(`/api/workspaces/${linkName}`, {
      data: { name: "Mine now" },
    });
    seen.push({
      title: await page.title(),
      page: await page.locator("body").innerText(),
      status: renamed.status(),
      answer: await renamed.json(),
    });
  }
  expect(seen[0].status).toBe(404);
  expect(seen[1]).toEqual(seen[0]);
});

test("a Contributor sees the Workspace's settings but can't change them", async ({
  page,
}) => {
  await page.goto("/sign-in?next=%2Facme-studio%2Fsettings");
  await signIn(page, "alex@example.com", seedPassword);
  await expect(page.getByText("Admins and Owners can change")).toBeVisible();
  await expect(page.getByRole("button", { name: "Save" })).toHaveCount(0);

  const renamed = await page.request.patch("/api/workspaces/acme-studio", {
    data: { name: "Mine now" },
  });
  expect(renamed.status()).toBe(403);
});

test("an Admin or Owner changes Roles on the Members page, and others only see them", async ({
  page,
}) => {
  const alex = page.getByRole("listitem").filter({ hasText: "Alex" });
  const dana = page.getByRole("listitem").filter({ hasText: "Dana" });
  const role = page.getByRole("button", { name: "Change the Role of" });

  // Sam is an Admin here, so an Owner is out of reach.
  await page.goto("/sign-in?next=%2Facme-studio");
  await signIn(page, "sam@example.com", seedPassword);
  await page.getByRole("link", { name: "Members" }).click();
  await expect(page.getByRole("heading", { name: "Members" })).toBeVisible();
  await expect(dana).toContainText("Owner");
  await expect(dana.getByRole("button")).toHaveCount(0);
  await alex.getByRole("button").click();
  await expect(page.getByRole("menuitemradio")).toHaveText([
    "Admin",
    "Contributor",
  ]);

  // Sam is the only Owner here.
  await page.goto("/side-project/members");
  await alex.getByRole("button").click();
  await page.getByRole("menuitemradio", { name: "Admin" }).click();
  await expect(page.getByText("Alex Lindqvist is now an Admin.")).toBeVisible();
  await expect(alex.getByRole("button")).toHaveText(/Admin$/);
  await page.reload();
  await expect(alex.getByRole("button")).toHaveText(/Admin$/);

  const sam = page.getByRole("listitem").filter({ hasText: "(you)" });
  await sam.getByRole("button").click();
  await page.getByRole("menuitemradio", { name: "Contributor" }).click();
  await expect(page.getByText("needs at least one Owner")).toBeVisible();
  await expect(sam.getByRole("button")).toHaveText(/Owner$/);

  await page.goto("/account");
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page).toHaveURL("/sign-in");
  await page.goto("/sign-in?next=%2Facme-studio%2Fmembers");
  await signIn(page, "alex@example.com", seedPassword);
  await expect(page.getByRole("listitem")).toHaveCount(3);
  await expect(role).toHaveCount(0);
});

test("signed-out requests are refused, and unknown files don't lead to sign-in", async ({
  request,
}) => {
  const refused = await request.post("/api/workspaces", {
    data: { name: "Nobody's", linkName: newLinkName() },
  });
  expect(refused.status()).toBe(401);

  const icon = await request.get("/favicon.ico");
  expect(icon.url()).toContain("/favicon.ico");
});
