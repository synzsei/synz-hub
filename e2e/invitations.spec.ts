import {
  createWorkspace,
  expect,
  field,
  linkFromEmail,
  newEmail,
  newLinkName,
  signUp,
  test,
} from "./fixtures";

test("invite someone new, who joins, is removed, comes back and leaves", async ({
  page,
  browser,
}) => {
  const [owner, guest] = [newEmail(), newEmail()];
  const linkName = newLinkName();
  await page.goto("/sign-up");
  await signUp(page, owner, "correct-horse");
  await page.goto(await linkFromEmail(owner));
  await createWorkspace(page, "Garden Club", linkName);

  await page.getByRole("link", { name: "Members" }).click();
  await field(page, "Email").fill(guest);
  await field(page, "Role").selectOption("Admin");
  await page.getByRole("button", { name: "Send Invitation" }).click();
  await expect(page.getByText(`${guest} is on its way`)).toBeVisible();
  const pending = page.getByRole("listitem").filter({ hasText: guest });
  await expect(pending).toContainText("Admin · Expires in 7 days");

  // It isn't for the person who sent it.
  const link = await linkFromEmail(guest);
  await page.goto(link);
  await expect(page.getByText("sent to a different email")).toBeVisible();

  const context = await browser.newContext();
  const guestPage = await context.newPage();
  await guestPage.goto(link);
  await expect(
    guestPage.getByRole("heading", { name: "You're invited to a Workspace" }),
  ).toBeVisible();
  await expect(guestPage.getByText("Garden Club")).toHaveCount(0);
  await guestPage.getByRole("link", { name: "Sign up" }).click();
  await signUp(guestPage, guest, "correct-horse");

  // Verifying the email leads back to the Invitation.
  await guestPage.goto(await linkFromEmail(guest, 2));
  await expect(
    guestPage.getByRole("heading", { name: "Join Garden Club" }),
  ).toBeVisible();

  // So does the home page, for someone who lost the link.
  await guestPage.goto("/");
  await expect(
    guestPage.getByRole("heading", { name: "You're invited" }),
  ).toBeVisible();
  await guestPage.getByRole("link", { name: "Join Garden Club" }).click();
  await guestPage.getByRole("button", { name: "Join Workspace" }).click();
  await expect(guestPage).toHaveURL(`/${linkName}`);
  await guestPage.goto(link);
  await expect(guestPage).toHaveURL(`/${linkName}`);

  await page.goto(`/${linkName}/members`);
  await expect(page.getByText("No pending Invitations.")).toBeVisible();
  const member = page.getByRole("listitem").filter({ hasText: guest });
  await expect(member.getByRole("button", { name: "Role" })).toHaveText(
    /Admin$/,
  );

  // Removed, they lose access on their next click in a page that's still open.
  await member.getByRole("button", { name: "Remove" }).click();
  await page.getByRole("button", { name: "Remove Member" }).click();
  await expect(page.getByText("is no longer a Member")).toBeVisible();
  await expect(member).toHaveCount(0);
  await guestPage.getByRole("link", { name: "Settings" }).click();
  await expect(
    guestPage.getByRole("heading", { name: "Name your first Workspace" }),
  ).toBeVisible();

  // Invited back, they're in the list again, and then leave by themselves.
  await field(page, "Email").fill(guest);
  await page.getByRole("button", { name: "Send Invitation" }).click();
  await guestPage.goto(await linkFromEmail(guest, 3));
  await guestPage.getByRole("button", { name: "Join Workspace" }).click();
  await expect(guestPage).toHaveURL(`/${linkName}`);
  await guestPage.getByRole("link", { name: "Members" }).click();
  await guestPage.getByRole("button", { name: "Leave" }).click();
  await guestPage.getByRole("button", { name: "Leave Workspace" }).click();
  await expect(
    guestPage.getByRole("heading", { name: "Name your first Workspace" }),
  ).toBeVisible();
  await context.close();
});

test("a canceled Invitation says so", async ({ page, browser }) => {
  const [owner, guest] = [newEmail(), newEmail()];
  const linkName = newLinkName();
  await page.goto("/sign-up");
  await signUp(page, owner, "correct-horse");
  await page.goto(await linkFromEmail(owner));
  await createWorkspace(page, "Garden Club", linkName);

  await page.getByRole("link", { name: "Members" }).click();
  await field(page, "Email").fill(guest);
  await page.getByRole("button", { name: "Send Invitation" }).click();
  await page.getByRole("button", { name: `Resend to ${guest}` }).click();
  await expect(page.getByText("on its way again")).toBeVisible();
  const link = await linkFromEmail(guest, 2);
  await page.getByRole("button", { name: "Cancel" }).click();
  await expect(page.getByText(`to ${guest} is canceled`)).toBeVisible();
  await expect(page.getByText("No pending Invitations.")).toBeVisible();

  const context = await browser.newContext();
  const guestPage = await context.newPage();
  await guestPage.goto("/sign-up");
  await signUp(guestPage, guest, "correct-horse");
  await guestPage.goto(await linkFromEmail(guest, 3));
  await expect(
    guestPage.getByRole("heading", { name: "Name your first Workspace" }),
  ).toBeVisible();
  await guestPage.goto(link);
  await expect(guestPage.getByText("was canceled")).toBeVisible();
  await context.close();
});
