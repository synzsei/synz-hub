import { expect, test } from "vitest";

import { progress } from "@/lib/progress";

test("Progress is the share of Done Tasks, leaving out Canceled ones", () => {
  expect(progress({ done: 6, active: 1, "not started": 3, canceled: 2 })).toBe(
    60,
  );
  expect(progress({ active: 1 })).toBe(0);
  expect(progress({ done: 3, canceled: 1 })).toBe(100);
  expect(progress({ done: 199, active: 1 })).toBe(99);
});

test("without Tasks to count, there's no Progress", () => {
  expect(progress({})).toBeNull();
  expect(progress({ canceled: 2 })).toBeNull();
});
