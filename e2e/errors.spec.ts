import { expect, newWorkspace, test } from "./fixtures";

test("a page that fails is reported, without what was on it", async ({
  page,
}) => {
  const reports: string[] = [];
  await page.route("**/envelope/**", async (route) => {
    reports.push(route.request().postData() ?? "");
    await route.fulfill({ json: {} });
  });
  const linkName = await newWorkspace(page);
  await page.goto(`/${linkName}/projects/new`);
  await page.evaluate(() =>
    setTimeout(() => {
      throw new Error('Can\'t show "Sam is leaving" to dana@example.com');
    }),
  );
  await expect.poll(() => reports.join()).toContain("Can't show");
  expect(reports.join()).toContain('"release":"test-release"');
  expect(reports.join()).not.toMatch(/Sam is leaving|dana@/);
});
