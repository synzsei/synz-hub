import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";

import { expect, type Page, test as base } from "@playwright/test";

import { outbox } from "../playwright.config";
import { codeFor, type GoogleProfile } from "../tests/fake-google";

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
      link = emails[nth - 1]?.text.match(/https?:\S+\/api\/\S+/)?.[0];
      return link;
    })
    .toBeTruthy();
  return link!;
}

export async function signUp(page: Page, email: string, password: string) {
  await page.getByLabel("Name").fill("Dana Test");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Sign up" }).click();
  await expect(
    page.getByRole("heading", { name: "Check your email" }),
  ).toBeVisible();
}

export async function signIn(page: Page, email: string, password: string) {
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
}

/** Stands in for Google's own page, which signs in or cancels right away. */
export async function googleAnswers(
  page: Page,
  answer: GoogleProfile | "cancel",
) {
  await page.route("https://accounts.google.com/**", async (route) => {
    const asked = new URL(route.request().url()).searchParams;
    const back = new URL(asked.get("redirect_uri")!);
    back.searchParams.set("state", asked.get("state")!);
    if (answer === "cancel") back.searchParams.set("error", "access_denied");
    else back.searchParams.set("code", codeFor(answer));
    await route.fulfill({ status: 302, headers: { location: back.href } });
  });
}
