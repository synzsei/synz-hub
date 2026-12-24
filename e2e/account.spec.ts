import { randomUUID } from "node:crypto";

import {
  createWorkspace,
  expect,
  field,
  googleAnswers,
  linkFromEmail,
  newEmail,
  newLinkName,
  signIn,
  signUp,
  test,
} from "./fixtures";

test("delete your account with your password", async ({ page }) => {
  const email = newEmail();
  const linkName = newLinkName();
  await page.goto("/sign-up");
  await signUp(page, email, "correct-horse");
  await page.goto(await linkFromEmail(email));
  await createWorkspace(page, "Garden Club", linkName);

  // The only Owner has to deal with the Workspace first.
  await page.goto("/account");
  const deletion = page.getByRole("region", { name: "Delete your account" });
  await deletion.getByRole("link", { name: "Garden Club" }).click();
  await expect(page).toHaveURL(`/${linkName}/members`);
  await page.goto(`/${linkName}/settings`);
  await field(page, "To confirm, type Garden Club").fill("Garden Club");
  await page
    .getByRole("button", { name: "Delete this Workspace for good" })
    .click();
  await expect(page).not.toHaveURL(`/${linkName}/settings`);

  await page.goto("/account");
  const button = page.getByRole("button", { name: `Delete ${email} for good` });
  await field(page, "Your password").fill("wrong-horse");
  await button.click();
  await expect(page.getByText("That isn't your password.")).toBeVisible();
  await field(page, "Your password").fill("correct-horse");
  await button.click();

  await expect(page.getByText("Your account is deleted.")).toBeVisible();
  await signIn(page, email, "correct-horse");
  await expect(
    page.getByText("That email and password don't match."),
  ).toBeVisible();
});

test("delete an account that only uses Google", async ({ page }) => {
  const email = newEmail();
  await googleAnswers(page, {
    sub: randomUUID(),
    email,
    email_verified: true,
    name: "Dana Test",
  });
  await page.goto("/sign-in?next=%2Faccount");
  await page.getByRole("button", { name: "Continue with Google" }).click();

  // They signed in a moment ago, which is what confirming would do.
  await expect(page).toHaveURL("/account");
  await page.getByRole("button", { name: `Delete ${email} for good` }).click();
  await expect(page.getByText("Your account is deleted.")).toBeVisible();
  await page.goto("/account");
  await expect(page.getByRole("heading", { name: "Sign in" })).toBeVisible();
});
