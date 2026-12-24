import { expect, test } from "vitest";

import { formatTaskKey, parseTaskKey } from "@/lib/task-rules";

test.each(["WEB-42", "web-42", "AB-1", "ABCDE-999999999"])(
  "%s is a Task Key",
  (text) => {
    expect(formatTaskKey(parseTaskKey(text)!)).toBe(text.toUpperCase());
  },
);

test.each([
  "WEB",
  "WEB-",
  "WEB-0",
  "WEB-042",
  "WEB-4.2",
  "W-1",
  "ABCDEF-1",
  "WEB-1234567890",
  "WEB-42 ",
  "members",
])("%j isn't a Task Key", (text) => {
  expect(parseTaskKey(text)).toBeNull();
});
