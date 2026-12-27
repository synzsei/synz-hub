// Shared by the server and the forms, so they always agree.
import { textProblem } from "./text-rules.ts";

export const projectColors = [
  "gray",
  "red",
  "orange",
  "yellow",
  "green",
  "teal",
  "blue",
  "purple",
  "pink",
] as const;
export type ProjectColor = (typeof projectColors)[number];

/** The fixed meanings a Status can have. */
export const statusCategories = [
  "not started",
  "active",
  "done",
  "canceled",
] as const;
export type StatusCategory = (typeof statusCategories)[number];

export const statusCategoryNames: Record<StatusCategory, string> = {
  "not started": "Not started",
  active: "Active",
  done: "Done",
  canceled: "Canceled",
};

/** How many Tasks there are in each category. */
export type TaskCounts = Record<StatusCategory, number>;

export const NO_TASKS: TaskCounts = {
  "not started": 0,
  active: 0,
  done: 0,
  canceled: 0,
};

/** What a new Project's workflow looks like, in order. */
export const defaultStatuses: { name: string; category: StatusCategory }[] = [
  { name: "Todo", category: "not started" },
  { name: "In Progress", category: "active" },
  { name: "In Review", category: "active" },
  { name: "Done", category: "done" },
  { name: "Canceled", category: "canceled" },
];

export const STATUS_NAME_MAX_LENGTH = 40;
/** Enough for any workflow, and a board with more would be unusable. */
export const STATUSES_MAX = 20;

export const statusNameProblem = (name: string) =>
  textProblem(name, "name", "Status", STATUS_NAME_MAX_LENGTH);

export const PROJECT_NAME_MAX_LENGTH = 80;
export const PROJECT_DESCRIPTION_MAX_LENGTH = 2000;
export const PREFIX_MIN_LENGTH = 2;
export const PREFIX_MAX_LENGTH = 5;

export const projectNameProblem = (name: string) =>
  textProblem(name, "name", "Project", PROJECT_NAME_MAX_LENGTH);

export function projectDescriptionProblem(description: string): string | null {
  return description.length > PROJECT_DESCRIPTION_MAX_LENGTH
    ? `Use at most ${PROJECT_DESCRIPTION_MAX_LENGTH} characters for the description.`
    : null;
}

/** What's wrong with a prefix, or null if it's fine. It may still be taken. */
export function prefixProblem(prefix: string): string | null {
  return /^[A-Z]{2,5}$/.test(prefix)
    ? null
    : `Use ${PREFIX_MIN_LENGTH}–${PREFIX_MAX_LENGTH} capital letters for the prefix, such as WEB.`;
}

/**
 * A prefix based on a Project's name: the start of a single word, or the first
 * letter of each of several. Empty if too little of the name can be used.
 */
export function suggestPrefix(name: string): string {
  const words = name
    .normalize("NFKD")
    .replace(/[\p{M}'’]/gu, "")
    .toUpperCase()
    .match(/[A-Z]+/g);
  if (!words) return "";
  const prefix =
    words.length === 1
      ? words[0].slice(0, 3)
      : words.map((word) => word[0]).join("");
  return prefix.length < PREFIX_MIN_LENGTH
    ? ""
    : prefix.slice(0, PREFIX_MAX_LENGTH);
}
