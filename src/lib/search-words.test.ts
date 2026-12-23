import { expect, test } from "vitest";

import { excerpt, hasAllWords, searchWords } from "@/lib/search-words";

test.each([
  ["Fix  the FORM", ["fix", "the", "form"]],
  ["example.com/plan-b", ["example", "com", "plan", "b"]],
  ["“Café” – naïve!", ["café", "naïve"]],
  ["a a 'b' & | ! :* \\", ["a", "b"]],
  [" ?! ", []],
])("searching for %s", (query, words) => {
  expect(searchWords(query)).toEqual(words);
});

test("a match is at the start of a word", () => {
  expect(hasAllWords("Fix the contact form", ["cont", "fix"])).toBe(true);
  expect(hasAllWords("Fix the contact form", ["tact"])).toBe(false);
});

const marked = (...args: Parameters<typeof excerpt>) =>
  excerpt(...args)
    .map(({ text, isMatch }) => (isMatch ? `[${text}]` : text))
    .join("");

test("an excerpt shows the match in its surroundings", () => {
  expect(marked("Call Dana,\n\nthen dig", ["dana", "d"])).toBe(
    "Call [Dana], then [d]ig",
  );
  const long = `${"word ".repeat(30)}needle ${"word ".repeat(30)}`;
  const shown = marked(long, ["needle"]);
  expect(shown).toMatch(/^…word .*\[needle\] word .*…$/);
  expect(shown.length).toBeLessThan(130);
  // Without a match, for a Task found by its key.
  expect(marked("Something", ["web"])).toBe("Something");
});
