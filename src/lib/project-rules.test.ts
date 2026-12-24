import { expect, test } from "vitest";

import { prefixProblem, suggestPrefix } from "@/lib/project-rules";

test.each([
  ["Website", "WEB"],
  ["Website relaunch", "WR"],
  ["  Élan vital & co. ", "EVC"],
  ["One two three four five six", "OTTFF"],
  ["Go", "GO"],
  ["X", ""],
  ["2027", ""],
  ["日本", ""],
])("%j suggests the prefix %j", (name, suggested) => {
  expect(suggestPrefix(name)).toBe(suggested);
  if (suggested) expect(prefixProblem(suggested)).toBeNull();
});
