import { createServer } from "node:http";

import { expect, newWorkspace, test } from "./fixtures";

/** What reaches Sentry. The app was built with this port as Sentry's address. */
const received: string[] = [];
const sentry = createServer(async (request, response) => {
  const chunks: Buffer[] = [];
  for await (const chunk of request) chunks.push(chunk);
  received.push(
    JSON.stringify(request.headers) + Buffer.concat(chunks).toString(),
  );
  response.setHeader("content-type", "application/json").end("{}");
});

// One after the other, since both listen on the same port.
test.describe.configure({ mode: "default" });
test.beforeAll(() => new Promise<void>((done) => sentry.listen(3199, done)));
test.afterAll(() => new Promise((done) => sentry.close(done)));

// As an ad blocker does.
test.beforeEach(({ page }) =>
  page.route(
    (url) => url.port === "3199" || /sentry|envelope/.test(url.href),
    (route) => route.abort("blockedbyclient"),
  ),
);

/** The report of an error, once it has arrived. */
async function reportOf(what: string): Promise<string> {
  const find = () => received.find((report) => report.includes(what)) ?? "";
  await expect.poll(find).not.toBe("");
  return find();
}

test("a page that fails is reported, without what was on it", async ({
  page,
}) => {
  const linkName = await newWorkspace(page);
  await page.goto(`/${linkName}/projects/new`);
  await page.evaluate(() =>
    setTimeout(() => {
      throw new Error('Can\'t show "Sam is leaving" to dana@example.com');
    }),
  );
  const report = await reportOf("Can't show");
  expect(report).toContain('"release":"test-release"');
  expect(report).toContain('"infer_ip":"never"');
  expect(report).not.toMatch(/Sam is leaving|dana@|cookie|forwarded-for/);
});

test("a page that fails for someone signed out is reported too", async ({
  page,
}) => {
  await page.goto("/reset-password?token=s3cret");
  await page.evaluate(() =>
    setTimeout(() => {
      throw new Error("Signed out and stuck");
    }),
  );
  expect(await reportOf("Signed out and stuck")).not.toContain("s3cret");
});
