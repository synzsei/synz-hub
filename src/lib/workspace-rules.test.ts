// @vitest-environment node
import { readdir } from "node:fs/promises";

import { expect, test } from "vitest";

import { linkNameProblem, suggestLinkName } from "@/lib/workspace-rules";

/** The first part of every address the app itself uses, such as "sign-in". */
async function appPages(folder = "src/app"): Promise<string[]> {
  const entries = await readdir(folder, { withFileTypes: true });
  const pages = entries
    .filter((entry) => entry.isDirectory() && !entry.name.startsWith("["))
    .map(({ name }) =>
      name.startsWith("(") ? appPages(`${folder}/${name}`) : [name],
    );
  return (await Promise.all(pages)).flat();
}

test("no Workspace can take the address of one of the app's own pages", async () => {
  const pages = await appPages();
  expect(pages).toEqual(expect.arrayContaining(["api", "sign-in", "account"]));
  for (const page of pages) {
    expect(linkNameProblem(page), page).toContain("reserved");
  }
});

test.each([
  ["Acme Studio", "acme-studio"],
  ["  Dana & Sam's  Café! ", "dana-sams-cafe"],
  ["日本", ""],
  ["a".repeat(39) + " b", "a".repeat(39)],
])("%j suggests the link name %j", (name, suggested) => {
  expect(suggestLinkName(name)).toBe(suggested);
});
