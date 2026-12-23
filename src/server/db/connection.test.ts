import { expect, test } from "vitest";

import { directUrl, strictSsl } from "@/server/db/connection";

test("the direct address drops -pooler and keeps everything else", () => {
  expect(
    directUrl("postgresql://me:p%40ss@ep-a-b-pooler.c-5.aws.neon.tech/db?x=1"),
  ).toBe("postgresql://me:p%40ss@ep-a-b.c-5.aws.neon.tech/db?x=1");
});

test("an address that is already direct is unchanged", () => {
  const url = "postgresql://me:pass@ep-a-b.c-5.aws.neon.tech/db";
  expect(directUrl(url)).toBe(url);
});

test("SSL always checks the server's certificate", () => {
  expect(strictSsl("postgresql://a:b@host.tech/db?sslmode=require")).toBe(
    "postgresql://a:b@host.tech/db?sslmode=verify-full",
  );
});
