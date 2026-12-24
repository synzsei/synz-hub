import { expect, test } from "vitest";

import {
  fits,
  labelsFor,
  mentionedIn,
  toReadable,
  toSaved,
  typedMention,
} from "@/lib/mentions";

const id = (n: number) => `0000000${n}-0000-4000-8000-000000000000`;
const member = (n: number, name: string) => ({
  userId: id(n),
  name,
  email: `${n}@example.com`,
});
const none = new Map<string, string>();

test("a name after @ is saved as an id, and shown as the current name", () => {
  const labels = labelsFor([member(1, "Ann"), member(2, "Ann Lee")], none);
  const saved = toSaved("@Ann Lee, ask @Ann.", labels);
  expect(saved).toBe(`@{${id(2)}}, ask @{${id(1)}}.`);
  expect(mentionedIn(saved)).toEqual([id(2), id(1)]);

  const names = new Map([
    [id(1), "Anna"],
    [id(2), "Ann Lee"],
  ]);
  expect(toReadable(saved, (id) => names.get(id)!).text).toBe(
    "@Ann Lee, ask @Anna.",
  );
});

test("other uses of @ stay as they are", () => {
  const labels = labelsFor([member(1, "Ann"), member(2, "C++ (Sam)")], none);
  for (const text of ["me@Ann.com", "@Annabel", "@ann", "@Bob", "@"]) {
    expect(toSaved(text, labels)).toBe(text);
  }
  expect(toSaved("(@C++ (Sam))", labels)).toBe(`(@{${id(2)}})`);
});

test("people with the same name stay apart", () => {
  const members = [member(1, "Sam"), member(2, "Sam"), member(3, "Alex")];
  const labels = labelsFor(members, none);
  expect([...labels.keys()]).toEqual([
    "Sam (1@example.com)",
    "Sam (2@example.com)",
    "Alex",
  ]);

  // Also when a text that mentions both is edited.
  const saved = `@{${id(2)}} and @{${id(1)}}`;
  const edit = toReadable(saved, () => "Sam");
  expect(edit.text).toBe("@Sam and @Sam (2)");
  expect(toSaved(edit.text, labelsFor(members, edit.labels))).toBe(saved);
});

test("a Former Member stays mentioned when the text is edited", () => {
  const edit = toReadable(`@{${id(1)}} left`, () => "Ann");
  const labels = labelsFor([member(2, "Ann")], edit.labels);
  expect(toSaved("@Ann left, @Ann (2@example.com)", labels)).toBe(
    `@{${id(1)}} left, @{${id(2)}}`,
  );
});

test("a Mention is recognized while it's typed", () => {
  expect(typedMention("Hi @Da", 6)).toEqual({ start: 3, query: "da" });
  expect(typedMention("Hi @Dana Re and", 11)).toEqual({
    start: 3,
    query: "dana re",
  });
  expect(typedMention("dana@example", 12)).toBeNull();
  expect(typedMention("@\n", 2)).toBeNull();
  expect(
    ["da", "re", "dana re", "", "ana", "x"].map((query) =>
      fits("Dana Reyes", query),
    ),
  ).toEqual([true, true, true, true, false, false]);
});
