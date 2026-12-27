import type { Locator } from "@playwright/test";

import { seedPassword } from "../src/server/db/seed";
import {
  createWorkspace,
  expect,
  field,
  linkFromEmail,
  newEmail,
  newLinkName,
  signIn,
  signUp,
  test,
} from "./fixtures";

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
    page.getByRole("button", { name: "Switch Workspace" }),
  ).toContainText("First Place");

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
    page.getByRole("heading", { name: "Your account", exact: true }),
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
  const members = page
    .getByRole("list", { name: "Members" })
    .getByRole("listitem");
  const alex = members.filter({ hasText: "Alex" });
  const dana = members.filter({ hasText: "Dana" });
  const roleOf = (row: Locator) =>
    row.getByRole("button", { name: "Change the Role of" });

  // Sam is an Admin here, so an Owner is out of reach.
  await page.goto("/sign-in?next=%2Facme-studio");
  await signIn(page, "sam@example.com", seedPassword);
  await page.getByRole("link", { name: "Members" }).click();
  await expect(page.getByRole("heading", { name: "Members" })).toBeVisible();
  await expect(dana).toContainText("Owner");
  await expect(dana.getByRole("button")).toHaveCount(0);
  await roleOf(alex).click();
  await expect(page.getByRole("menuitemradio")).toHaveText([
    "Admin",
    "Contributor",
  ]);

  // Sam is the only Owner here.
  await page.goto("/side-project/members");
  await roleOf(alex).click();
  await page.getByRole("menuitemradio", { name: "Admin" }).click();
  await expect(page.getByText("Alex Lindqvist is now an Admin.")).toBeVisible();
  await expect(roleOf(alex)).toHaveText(/Admin$/);
  await page.reload();
  await expect(roleOf(alex)).toHaveText(/Admin$/);

  const sam = members.filter({ hasText: "(you)" });
  await roleOf(sam).click();
  await page.getByRole("menuitemradio", { name: "Contributor" }).click();
  await expect(page.getByText("needs at least one Owner")).toBeVisible();
  await expect(roleOf(sam)).toHaveText(/Owner$/);

  await page.goto("/account");
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page).toHaveURL("/sign-in");
  await page.goto("/sign-in?next=%2Facme-studio%2Fmembers");
  await signIn(page, "alex@example.com", seedPassword);
  await expect(members).toHaveCount(3);
  // Their own "Leave" is the only control.
  await expect(members.getByRole("button")).toHaveText(["Leave"]);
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

test("deleting a Workspace sends everyone who had it open somewhere else", async ({
  page,
  context,
}) => {
  const email = newEmail();
  const [kept, gone] = [newLinkName(), newLinkName()];
  await page.goto("/sign-up");
  await signUp(page, email, "correct-horse");
  await page.goto(await linkFromEmail(email));
  await createWorkspace(page, "Kept Place", kept);
  await page.goto("/new-workspace");
  await createWorkspace(page, "Gone Place", gone);

  const otherTab = await context.newPage();
  await otherTab.goto(`/${gone}`);
  await otherTab.getByRole("link", { name: "Settings" }).click();
  await expect(
    otherTab.getByRole("heading", { name: "Delete this Workspace" }),
  ).toBeVisible();

  await page.getByRole("link", { name: "Settings" }).click();
  await field(page, "To confirm, type Gone Place").fill("gone place");
  await page.getByRole("button", { name: "for good" }).click();
  await expect(page.getByText("name exactly: Gone Place")).toBeVisible();
  await field(page, "To confirm, type Gone Place").fill("Gone Place");
  await page.getByRole("button", { name: "for good" }).click();
  await expect(page).toHaveURL(`/${kept}`);

  // Its next refresh finds nothing.
  await expect(otherTab).toHaveURL(`/${kept}`, { timeout: 30_000 });
  await expect(
    otherTab.getByRole("button", { name: "Switch Workspace" }),
  ).toContainText("Kept Place");
});
