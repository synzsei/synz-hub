// Shared by the server and the forms, so they always agree.
import type { StatusCategory } from "./project-rules.ts";
import { textProblem } from "./text-rules.ts";

export const TASK_TITLE_MAX_LENGTH = 200;
export const TASK_DESCRIPTION_MAX_LENGTH = 20_000;

export const taskTitleProblem = (title: string) =>
  textProblem(title, "title", "Task", TASK_TITLE_MAX_LENGTH);

export function taskDescriptionProblem(description: string): string | null {
  return description.length > TASK_DESCRIPTION_MAX_LENGTH
    ? `Use at most ${TASK_DESCRIPTION_MAX_LENGTH.toLocaleString("en")} characters for the description.`
    : null;
}

/**
 * What an Activity Entry can be about. "created" has no values, and neither
 * does "description", whose text would be too long to show. A Status is kept
 * by name, so the entry stays true after it's renamed or deleted. An Assignee
 * is kept by User id, so the entry holds no personal details. "project" keeps
 * the Task Keys from before and after the move.
 */
export const activityFields = [
  "created",
  "title",
  "description",
  "status",
  "assignee",
  "priority",
  "due date",
  "project",
] as const;
export type ActivityField = (typeof activityFields)[number];

/** Shown instead of the name of someone who deleted their account. */
export const DELETED_USER = "Deleted User";

export type TaskKey = { prefix: string; number: number };

/** Reads a Task Key such as WEB-42, in capitals or not. Null if it isn't one. */
export function parseTaskKey(text: string): TaskKey | null {
  const match = /^([a-z]{2,5})-([1-9]\d{0,8})$/i.exec(text);
  return match && { prefix: match[1].toUpperCase(), number: Number(match[2]) };
}

export const formatTaskKey = ({ prefix, number }: TaskKey) =>
  `${prefix}-${number}`;

/** From most to least pressing. */
export const priorities = ["urgent", "high", "medium", "low", "none"] as const;
export type Priority = (typeof priorities)[number];

export const priorityNames: Record<Priority, string> = {
  urgent: "Urgent",
  high: "High",
  medium: "Medium",
  low: "Low",
  none: "None",
};

/**
 * Whether a Task's Due Date is over for someone for whom it's `today`. Nothing
 * is Overdue in an Archived Project.
 */
export const isOverdue = (
  task: { dueDate: string | null },
  category: StatusCategory,
  today: string,
  isArchived = false,
) =>
  task.dueDate !== null &&
  task.dueDate < today &&
  isOpen(category) &&
  !isArchived;

/** Whether a Task is due on this very day, and there's still work on it. */
export const isDueToday = (
  task: { dueDate: string | null },
  category: StatusCategory,
  today: string,
  isArchived = false,
) => task.dueDate === today && isOpen(category) && !isArchived;

/** Whether work on a Task under a Status of this category isn't over yet. */
export const isOpen = (category: StatusCategory) =>
  category === "not started" || category === "active";
