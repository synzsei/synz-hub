import { expect, test } from "vitest";

import { dayAt, dayProblem, formatDay } from "@/lib/days";
import { isDueToday, isOverdue } from "@/lib/task-rules";

test("a Task is Overdue once its Due Date has ended where the viewer is", () => {
  // Already January 6 in Manila, still January 5 in Los Angeles.
  const moment = new Date("2027-01-05T16:30:00Z");
  const manila = dayAt(moment, "Asia/Manila");
  const losAngeles = dayAt(moment, "America/Los_Angeles");
  expect([manila, losAngeles]).toEqual(["2027-01-06", "2027-01-05"]);

  const due = { dueDate: "2027-01-05" };
  expect(isOverdue(due, "active", manila)).toBe(true);
  expect(isOverdue(due, "active", losAngeles)).toBe(false);
  expect(isOverdue(due, "not started", manila)).toBe(true);
  expect(isOverdue(due, "done", manila)).toBe(false);
  expect(isOverdue(due, "canceled", manila)).toBe(false);
  expect(isOverdue({ dueDate: null }, "active", manila)).toBe(false);

  // Until then it's due today, if there's still work on it.
  expect(isDueToday(due, "active", losAngeles)).toBe(true);
  expect(isDueToday(due, "active", manila)).toBe(false);
  expect(isDueToday(due, "done", losAngeles)).toBe(false);
  expect(isDueToday(due, "canceled", losAngeles)).toBe(false);
  expect(isDueToday(due, "active", losAngeles, true)).toBe(false);
});

test.each(["2027-02-29", "2027-13-01", "0202-01-01", "2027-1-5", "x", ""])(
  "%j isn't a day",
  (day) => {
    expect(dayProblem(day)).not.toBeNull();
  },
);

test("days are shown the same in every timezone", () => {
  expect(dayProblem("2028-02-29")).toBeNull();
  expect(formatDay("2028-02-29", "2028-01-01")).toBe("Feb 29");
  expect(formatDay("2028-02-29", "2027-12-31")).toBe("Feb 29, 2028");
});
