import { expect, test } from "vitest";

import {
  type Filters,
  fitsFilters,
  isFiltered,
  priorityChoices,
  readFilters,
  readSort,
  sortTasks,
  staysInPlace,
  withParam,
} from "@/lib/task-filters";
import type { Priority } from "@/lib/task-rules";

const params = (query: string) => new URLSearchParams(query);

test("filters are read from the address, ignoring what isn't a choice", () => {
  const choices = {
    priority: priorityChoices,
    status: [{ value: "In Progress", label: "In Progress" }],
  };
  expect(
    readFilters(
      params("priority=low&priority=urgent&priority=x&status=Gone&color=red"),
      choices,
    ),
  ).toEqual({ priority: ["urgent", "low"], status: [] });
  const none = readFilters(params("priority=&status=%00"), choices);
  expect(isFiltered(none)).toBe(false);
  expect(readSort(params("sort=due"))).toBe("due");
  for (const wrong of ["", "sort=", "sort=x", "sort=toString"]) {
    expect(readSort(params(wrong))).toBeNull();
  }
});

test("changing one filter keeps the rest of the address", () => {
  const changed = withParam(params("due=today&sort=due&due=none"), "due", [
    "week",
  ]);
  expect(changed.toString()).toBe("sort=due&due=week");
  expect(withParam(changed, "due", []).toString()).toBe("sort=due");
});

const none = { status: [], assignee: [], priority: [], due: [] };
const todo = { name: "Todo", category: "not started" as const };
const done = { name: "Done", category: "done" as const };
const task = {
  assignee: null as { userId: string } | null,
  priority: "none" as Priority,
  dueDate: null as string | null,
};
const fits = (
  changes: Partial<typeof task>,
  filters: Partial<Filters<keyof typeof none>>,
  status: typeof todo | typeof done = todo,
) =>
  fitsFilters(
    { ...task, ...changes },
    status,
    { ...none, ...filters },
    "2027-03-10",
  );

test("a Task fits if it fits every filter that's used", () => {
  expect(fits({}, {})).toBe(true);
  expect(fits({}, { status: ["Todo", "Done"] })).toBe(true);
  expect(fits({}, { status: ["Done"] })).toBe(false);
  expect(fits({}, { assignee: ["nobody"] })).toBe(true);
  expect(fits({ assignee: { userId: "u1" } }, { assignee: ["u1"] })).toBe(true);
  expect(fits({ assignee: { userId: "u1" } }, { assignee: ["nobody"] })).toBe(
    false,
  );
  expect(
    fits({ priority: "high" }, { priority: ["high"], status: ["Done"] }),
  ).toBe(false);
});

test("Due Date filters", () => {
  const due = (dueDate: string | null, status?: typeof done) =>
    ["overdue", "today", "week", "none"].filter((filter) =>
      fits({ dueDate }, { due: [filter] }, status),
    );
  expect(due(null)).toEqual(["none"]);
  expect(due("2027-03-09")).toEqual(["overdue"]);
  expect(due("2027-03-09", done)).toEqual([]);
  expect(due("2027-03-10")).toEqual(["today", "week"]);
  expect(due("2027-03-17")).toEqual(["week"]);
  expect(due("2027-03-18")).toEqual([]);
  // Nothing is Overdue in an Archived Project.
  const overdue = { ...none, due: ["overdue"] };
  const late = { ...task, dueDate: "2020-01-01" };
  expect(fitsFilters(late, todo, overdue, "2027-03-10")).toBe(true);
  expect(fitsFilters(late, todo, overdue, "2027-03-10", true)).toBe(false);
  // On the server nobody knows what day it is for the viewer.
  const filters = { ...none, due: ["overdue"] };
  expect(
    fitsFilters({ ...task, dueDate: "2020-01-01" }, todo, filters, null),
  ).toBe(false);
});

test("sorting keeps Board Order where Tasks are equal", () => {
  const tasks = (
    [
      ["a", "none", null, "01", "05"],
      ["b", "low", "2027-05-01", "02", "09"],
      ["c", "urgent", "2027-04-01", "03", "03"],
      ["d", "low", null, "04", "04"],
    ] as const
  ).map(([key, priority, dueDate, createdAt, updatedAt]) => ({
    key,
    priority,
    dueDate,
    createdAt,
    updatedAt,
  }));
  const sorted = (sort: Parameters<typeof sortTasks>[1]) =>
    sortTasks(tasks, sort)
      .map(({ key }) => key)
      .join("");
  expect(sorted(null)).toBe("abcd");
  expect(sorted("priority")).toBe("cbda");
  expect(sorted("due")).toBe("cbad");
  expect(sorted("newest")).toBe("dcba");
  expect(sorted("oldest")).toBe("abcd");
  expect(sorted("updated")).toBe("badc");
});

test("a Task that changed is still in its place if its filters and sort agree", () => {
  const before = {
    ...task,
    priority: "high" as Priority,
    dueDate: "2027-03-10" as string | null,
    status: { id: "s1", ...todo } as { id: string } & (
      typeof todo | typeof done
    ),
    createdAt: "01",
    updatedAt: "01",
  };
  const stays = (address: string, changes: Partial<typeof before>) =>
    staysInPlace(
      { ...before, statusId: "s1" },
      { ...before, ...changes },
      params(address),
      "2027-03-10",
    );

  const everything = {
    priority: "low" as Priority,
    dueDate: null,
    assignee: { userId: "u1" },
    updatedAt: "02",
  };
  expect(stays("", everything)).toBe(true);
  expect(stays("", { status: { id: "s2", ...done } })).toBe(false);

  expect(stays("priority=high&due=today", { updatedAt: "02" })).toBe(true);
  expect(stays("priority=high&priority=low", everything)).toBe(true);
  expect(stays("priority=high", everything)).toBe(false);
  expect(stays("due=today", everything)).toBe(false);
  expect(stays("status=Todo", everything)).toBe(true);

  expect(stays("sort=newest", everything)).toBe(true);
  for (const sort of ["priority", "due", "updated"]) {
    expect(stays(`sort=${sort}`, {})).toBe(true);
    expect(stays(`sort=${sort}`, everything)).toBe(false);
  }
});
