import { randomUUID } from "node:crypto";

import {
  createProject,
  expect,
  field,
  googleAnswers,
  holdStart,
  linkFromEmail,
  newEmail,
  newWorkspace,
  signIn,
  signUp,
  test,
} from "./fixtures";

test("sign up, verify, sign out, and return to the page you wanted", async ({
  page,
}) => {
  const email = newEmail();

  await page.goto("/account");
  await expect(page).toHaveURL("/sign-in?next=%2Faccount");
  await page.getByRole("link", { name: "Sign up" }).click();
  await signUp(page, email, "correct-horse");

  await page.goto(await linkFromEmail(email));
  await expect(page).toHaveURL("/account");
  await expect(page.getByText(email, { exact: true })).toBeVisible();

  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page).toHaveURL("/sign-in");

  await page.goto("/account");
  await expect(page).toHaveURL("/sign-in?next=%2Faccount");
  await signIn(page, email, "correct-horse");
  await expect(page).toHaveURL("/account");
});

test("an unverified User stays on the check-email page and can ask again", async ({
  page,
}) => {
  const email = newEmail();
  await page.goto("/sign-up");
  await signUp(page, email, "correct-horse");

  await page.goto("/");
  await expect(page).toHaveURL("/sign-in");
  await signIn(page, email, "correct-horse");
  await expect(page).toHaveURL("/check-email");

  await expect(field(page, "Email")).toHaveValue(email);
  await page.getByRole("button", { name: "Send another email" }).click();
  await expect(page.getByRole("status")).toContainText("on its way");

  await page.goto(await linkFromEmail(email, 2));
  await expect(
    page.getByRole("heading", { name: "Name your first Workspace" }),
  ).toBeVisible();
});

test("a form that's sent while the app still starts isn't lost", async ({
  page,
}) => {
  const email = newEmail();
  await page.goto("/sign-up");
  await signUp(page, email, "correct-horse");
  await page.goto(await linkFromEmail(email));
  await page.getByRole("link", { name: "Your account" }).click();
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page).toHaveURL("/sign-in");

  const start = await holdStart(page);
  await page.goto("/sign-in?next=%2Faccount", { waitUntil: "commit" });
  await signIn(page, email, "correct-horse");
  start();
  await expect(page).toHaveURL("/account");
});

test("what's typed while the app still starts is sent as it shows", async ({
  page,
}) => {
  const linkName = await newWorkspace(page);
  await createProject(page, linkName, "Planting", "PLANT");
  const title = field(page, "New Task");
  const open = async (path = "projects/PLANT") => {
    const start = await holdStart(page);
    await page.goto(`/${linkName}/${path}`, { waitUntil: "commit" });
    return start;
  };
  const expectAdded = async (name: string) => {
    await expect(page.getByRole("link", { name })).toBeVisible();
    await expect(title).toHaveValue("");
  };

  // Sent before it has started.
  let start = await open();
  await title.fill("Dig the beds");
  await title.press("Enter");
  start();
  await expectAdded("Dig the beds");
  await page.unrouteAll();

  // Sent after.
  start = await open();
  await title.fill("Order seeds");
  start();
  await page.waitForLoadState("networkidle");
  await page.getByRole("button", { name: "Add Task" }).click();
  await expectAdded("Order seeds");
  await page.unrouteAll();

  // A Comment is kept in another way.
  start = await open("PLANT-1");
  await field(page, "New Comment").fill("Is it dry?");
  start();
  await page.waitForLoadState("networkidle");
  await page.getByRole("button", { name: "Comment", exact: true }).click();
  await expect(field(page, "New Comment")).toHaveValue("");
  await expect(
    page.getByRole("region", { name: "Timeline" }).getByText("Is it dry?"),
  ).toBeVisible();
});

test("reset a forgotten password", async ({ page }) => {
  const email = newEmail();
  await page.goto("/sign-up");
  await signUp(page, email, "old-password");
  await page.goto(await linkFromEmail(email));
  await page.getByRole("link", { name: "Your account" }).click();
  await page.getByRole("button", { name: "Sign out" }).click();

  await page.getByRole("link", { name: "Forgot your password?" }).click();
  // Both pages have an Email field, so wait for the right one.
  await expect(page).toHaveURL("/forgot-password");
  await expect(
    page.getByRole("heading", { name: "Forgot your password?" }),
  ).toBeVisible();
  await field(page, "Email").fill(email);
  await page.getByRole("button", { name: "Email me a link" }).click();
  await expect(page.getByRole("status")).toContainText("on its way");

  const link = await linkFromEmail(email, 2);
  await page.goto(link);
  await field(page, "New password").fill("new-password");
  await page.getByRole("button", { name: "Save new password" }).click();
  await expect(page.getByRole("status")).toContainText("password was changed");

  await signIn(page, email, "old-password");
  await expect(
    page.getByText("That email and password don't match."),
  ).toBeVisible();
  await signIn(page, email, "new-password");
  await expect(
    page.getByRole("heading", { name: "Name your first Workspace" }),
  ).toBeVisible();

  await page.goto(link);
  await expect(
    page.getByRole("heading", { name: "This link doesn't work" }),
  ).toBeVisible();
});

test("a broken verification link offers a new one", async ({ page }) => {
  await page.goto(
    "/api/auth/verify-email?token=broken&callbackURL=%2Fverify-email",
  );
  await expect(
    page.getByRole("heading", { name: "This link doesn't work" }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Send another email" }),
  ).toBeVisible();
});

test("a verification link that's opened again leads straight to sign in", async ({
  page,
}) => {
  const answer = await page.request.get("/verify-email?next=%2Facme", {
    maxRedirects: 0,
  });
  // An answer of its own. As part of a page, it would show an empty one first.
  expect(answer.status()).toBe(307);
  await page.goto("/verify-email?next=%2Facme");
  await expect(page.getByText("Your email is verified.")).toBeVisible();
  await expect(page).toHaveURL("/sign-in?message=email-verified&next=%2Facme");
});

test("sign up with Google and return to the page you wanted", async ({
  page,
}) => {
  const email = newEmail();
  await googleAnswers(page, {
    sub: randomUUID(),
    email,
    email_verified: true,
    name: "Dana Test",
  });

  await page.goto("/account");
  await page.getByRole("link", { name: "Sign up" }).click();
  await expect(page.getByRole("heading", { name: "Sign up" })).toBeVisible();
  await page.getByRole("button", { name: "Continue with Google" }).click();

  await expect(page).toHaveURL("/account");
  await expect(page.getByText(email, { exact: true })).toBeVisible();
});

test("canceling at Google returns to sign-in with a message", async ({
  page,
}) => {
  await googleAnswers(page, "cancel");
  await page.goto("/sign-in?next=%2Faccount");
  await page.getByRole("button", { name: "Continue with Google" }).click();

  await expect(page.getByRole("heading", { name: "Sign in" })).toBeVisible();
  await expect(page.getByText("You canceled signing in")).toBeVisible();
  await expect(page.getByRole("link", { name: "Sign up" })).toHaveAttribute(
    "href",
    "/sign-up?next=%2Faccount",
  );
});

test("returning from Google too late says so", async ({ page }) => {
  await page.goto("/api/auth/callback/google?error=access_denied&state=old");
  await expect(page.getByRole("heading", { name: "Sign in" })).toBeVisible();
  await expect(page.getByText("took too long")).toBeVisible();
});
