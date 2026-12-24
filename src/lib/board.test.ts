import { expect, test } from "vitest";

import { moveTo, placeAt, positionOf } from "@/lib/board";

const tasks = ["A1", "A2", "A3", "B1", "B2"].map((key) => ({
  key,
  statusId: key[0],
}));
const order = (moved: typeof tasks) =>
  ["A", "B", "C"]
    .map((status) =>
      moved
        .filter(({ statusId }) => statusId === status)
        .map(({ key }) => key)
        .join(" "),
    )
    .join(" | ");

test.each([
  ["A1", "A", 2, "A2 A3 A1 | B1 B2 | "],
  ["A3", "A", 0, "A3 A1 A2 | B1 B2 | "],
  ["A2", "A", 1, "A1 A2 A3 | B1 B2 | "],
  ["A2", "B", 1, "A1 A3 | B1 A2 B2 | "],
  ["B1", "A", 99, "A1 A2 A3 B1 | B2 | "],
  ["A1", "C", 0, "A2 A3 | B1 B2 | A1"],
])("%s moved to %s at %i", (key, statusId, position, expected) => {
  const place = placeAt(tasks, key, statusId, position);
  expect(order(moveTo(tasks, key, place))).toBe(expected);
});

test("a place still makes sense after its neighbours moved away", () => {
  expect(positionOf(["a", "b", "c"], { above: "a", below: "b" })).toBe(1);
  expect(positionOf(["b", "a", "c"], { above: "a", below: "b" })).toBe(2);
  expect(positionOf(["b", "c"], { above: "gone", below: "c" })).toBe(1);
  expect(positionOf(["b", "c"], { above: null, below: "b" })).toBe(0);
  expect(positionOf(["b", "c"], { above: "gone", below: null })).toBe(2);
  expect(positionOf(["b", "c"], { above: null, below: null })).toBe(2);
  expect(order(moveTo(tasks, "gone", placeAt(tasks, "gone", "A", 0)))).toBe(
    order(tasks),
  );
});
