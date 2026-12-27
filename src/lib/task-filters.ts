import { addDays } from "./days.ts";
import type { StatusCategory } from "./project-rules.ts";
import {
  isOverdue,
  priorities,
  type Priority,
  priorityNames,
} from "./task-rules.ts";

// Which Tasks a screen shows, and in which order. It all lives in the address,
// such as "?priority=high&due=overdue&sort=due", so a copied link opens the
// same view.

/** What someone can choose for one filter. */
export type Choice = {
  value: string;
  label: string;
  /** Of a Status, to show its mark. */
  category?: StatusCategory;
};
export type Choices<Name extends string> = Record<Name, Choice[]>;
/** What someone chose. An empty filter lets everything through. */
export type Filters<Name extends string> = Record<Name, string[]>;

export const NOBODY = "nobody";

export const priorityChoices: Choice[] = priorities.map((value) => ({
  value,
  label: priorityNames[value],
}));

export const dueChoices = [
  { value: "overdue", label: "Overdue" },
  { value: "today", label: "Today" },
  { value: "week", label: "Next 7 days" },
  { value: "none", label: "No Due Date" },
] as const satisfies Choice[];

/** The ways to sort, besides Board Order. */
export const taskSorts = {
  priority: "Priority",
  due: "Due Date",
  newest: "Newest first",
  oldest: "Oldest first",
  updated: "Last updated",
} as const;
export type TaskSort = keyof typeof taskSorts;

/** Reads the filters from an address. Whatever isn't a choice is ignored. */
export function readFilters<Name extends string>(
  params: URLSearchParams,
  choices: Choices<Name>,
): Filters<Name> {
  const names = Object.keys(choices) as Name[];
  return Object.fromEntries(
    names.map((name) => {
      const asked = params.getAll(name);
      return [
        name,
        choices[name]
          .map(({ value }) => value)
          .filter((value) => asked.includes(value)),
      ];
    }),
  ) as Filters<Name>;
}

export function readSort(params: URLSearchParams): TaskSort | null {
  const sort = params.get("sort") ?? "";
  return Object.hasOwn(taskSorts, sort) ? (sort as TaskSort) : null;
}

/** The same address, with other values for one of its parts. */
export function withParam(
  params: URLSearchParams,
  name: string,
  values: string[],
): URLSearchParams {
  const changed = new URLSearchParams(params);
  changed.delete(name);
  for (const value of values) changed.append(name, value);
  return changed;
}

export const isFiltered = (filters: Filters<string>) =>
  Object.values(filters).some((chosen) => chosen.length > 0);

type FilteredTask = {
  assignee: { userId: string } | null;
  priority: Priority;
  dueDate: string | null;
};

/**
 * Whether a Task fits every filter. `today` is null while the viewer's day
 * isn't known yet, and then no Task fits a filter that depends on it.
 */
export function fitsFilters(
  task: FilteredTask,
  status: { name: string; category: StatusCategory },
  filters: Filters<"status" | "assignee" | "priority" | "due">,
  today: string | null,
  isArchived = false,
): boolean {
  const fits = (chosen: string[], value: string) =>
    chosen.length === 0 || chosen.includes(value);
  return (
    fits(filters.status, status.name) &&
    fits(filters.assignee, task.assignee?.userId ?? NOBODY) &&
    fits(filters.priority, task.priority) &&
    (filters.due.length === 0 ||
      filters.due.some((due) =>
        fitsDue(task, status.category, due, today, isArchived),
      ))
  );
}

function fitsDue(
  task: FilteredTask,
  category: StatusCategory,
  due: string,
  today: string | null,
  isArchived: boolean,
): boolean {
  if (due === "none") return task.dueDate === null;
  if (task.dueDate === null || today === null) return false;
  if (due === "overdue") {
    return isOverdue(task, category, today, isArchived);
  }
  if (due === "today") return task.dueDate === today;
  return task.dueDate >= today && task.dueDate <= addDays(today, 7);
}

type SortedTask = {
  priority: Priority;
  dueDate: string | null;
  createdAt: string;
  updatedAt: string;
};

const compare = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);
/** Later than any day, for Tasks without one. */
const NEVER = "9999";

const orders: Record<TaskSort, (a: SortedTask, b: SortedTask) => number> = {
  priority: (a, b) =>
    priorities.indexOf(a.priority) - priorities.indexOf(b.priority),
  due: (a, b) => compare(a.dueDate ?? NEVER, b.dueDate ?? NEVER),
  newest: (a, b) => compare(b.createdAt, a.createdAt),
  oldest: (a, b) => compare(a.createdAt, b.createdAt),
  updated: (a, b) => compare(b.updatedAt, a.updatedAt),
};

/**
 * Where a Task is now, that was seen with these filters and this sort and may
 * have changed since. What the address asks for isn't checked first: a filter
 * that's ignored only makes this say it's hidden.
 */
export function placeSince(
  before: Omit<SortedTask, "createdAt"> & { statusId: string },
  now: FilteredTask & {
    status: { id: string; name: string; category: StatusCategory };
    updatedAt: string;
  },
  params: URLSearchParams,
  today: string,
  isArchived = false,
): "same" | "other" | "hidden" {
  const filters = {
    status: params.getAll("status"),
    assignee: params.getAll("assignee"),
    priority: params.getAll("priority"),
    due: params.getAll("due"),
  };
  if (!fitsFilters(now, now.status, filters, today, isArchived)) {
    return "hidden";
  }
  const sort = readSort(params);
  // Nothing changes when a Task was created.
  const createdAt = "";
  const isSame =
    now.status.id === before.statusId &&
    (!sort ||
      orders[sort]({ ...before, createdAt }, { ...now, createdAt }) === 0);
  return isSame ? "same" : "other";
}

/** Sorts Tasks. Where they're equal, or without a sort, their order stays. */
export const sortTasks = <Task extends SortedTask>(
  tasks: Task[],
  sort: TaskSort | null,
): Task[] => (sort ? tasks.toSorted(orders[sort]) : tasks);
