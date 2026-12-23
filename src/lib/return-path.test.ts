import { expect, test } from "vitest";

import { safeReturnPath, withReturnPath } from "@/lib/return-path";

test("paths inside the app are kept", () => {
  expect(safeReturnPath("/acme/WEB-42?tab=activity#c1")).toBe(
    "/acme/WEB-42?tab=activity#c1",
  );
});

test.each([
  undefined,
  "",
  "account",
  ["/a", "/b"],
  "https://evil.example",
  "//evil.example",
  "/\\evil.example",
  "/\t/evil.example",
  "/x/..//evil.example",
  "javascript:alert(1)",
])("%j falls back to the home page", (value) => {
  expect(safeReturnPath(value)).toBe("/");
});

test("the return path is added only when it matters", () => {
  expect(withReturnPath("/sign-in", "/")).toBe("/sign-in");
  expect(withReturnPath("/sign-in", "/a?b=c&d=e")).toBe(
    "/sign-in?next=%2Fa%3Fb%3Dc%26d%3De",
  );
});
