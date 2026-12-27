import { seedPassword } from "../src/server/db/seed";
import {
  createProject,
  expect,
  expectBehind,
  field,
  pointed,
  settle,
  signIn,
  test,
} from "./fixtures";

const letters = () =>
  Array.from({ length: 5 }, () =>
    String.fromCharCode(65 + Math.floor(Math.random() * 26)),
  ).join("");

test("mention someone in a Comment, who gets a Notification that leads there", async ({
  page,
  browser,
}) => {
  const prefix = letters();
  await page.goto("/sign-in");
  await signIn(page, "dana@example.com", seedPassword);
  await expect(page).toHaveURL("/acme-studio");
  await createProject(page, "acme-studio", `Garden ${prefix}`, prefix);
  await field(page, "New Task").fill("Dig the beds");
  await page.getByRole("button", { name: "Add Task" }).click();
  await page.getByRole("link", { name: "Dig the beds" }).click();

  const context = await browser.newContext();
  const alex = await context.newPage();
  await alex.goto("/sign-in?next=%2Facme-studio");
  await signIn(alex, "alex@example.com", seedPassword);
  const inbox = alex.getByRole("link", { name: /^Inbox/ });
  await expect(inbox).toHaveText("Inbox");

  // By keyboard only, from the "@" to the end of the name.
  await field(page, "New Comment").pressSequentially("Can you help, @al");
  await expect(page.getByRole("listbox").getByRole("option")).toHaveText([
    "Alex Lindqvist",
  ]);
  await page.keyboard.press("Enter");
  await page.keyboard.type("today?");
  await expect(field(page, "New Comment")).toHaveValue(
    "Can you help, @Alex Lindqvist today?",
  );
  await page.getByRole("button", { name: "Comment", exact: true }).click();
  const comment = (page: typeof alex) =>
    page.getByRole("listitem").filter({ hasText: "Can you help" });
  await expect(comment(page).locator(".mention")).toHaveText("@Alex Lindqvist");

  // It reaches a page that's already open.
  await expect(inbox).toHaveText("Inbox1 unread", { timeout: 30_000 });
  await inbox.click();
  const row = alex.getByRole("listitem").filter({ hasText: `${prefix}-1` });
  await row.hover();
  await expectBehind(pointed(alex.locator("main")), row);
  await alex
    .getByRole("link", { name: `mentioned you in ${prefix}-1 Dig the beds` })
    .click();
  await expect(alex).toHaveURL(new RegExp(`/acme-studio/${prefix}-1#comment-`));
  await expect(comment(alex)).toBeVisible();
  await expect(inbox).toHaveText("Inbox");

  // On a phone, a title that breaks beside its button would fit without it. It
  // stays as it is while someone looks at it.
  await field(page, "New Comment").fill("Shall we ask @Alex");
  await expect(page.getByRole("listbox").getByRole("option")).toHaveCount(1);
  await page.keyboard.press("Enter");
  await page.getByRole("button", { name: "Comment", exact: true }).click();
  await alex.setViewportSize({ width: 430, height: 932 });
  await alex.goto("/acme-studio/inbox");
  const read = row.getByRole("button", { name: /^Mark as read/ });
  await expect(read).toHaveCount(1, { timeout: 30_000 });
  const height = async () => (await row.first().boundingBox())!.height;
  const before = await height();
  await read.click();
  await expect(read).toHaveCount(0);
  await settle(alex);
  expect(await height()).toBe(before);
  await alex.reload();
  await expect.poll(height).toBeLessThan(before);
  await context.close();
});
