// Shared by the server and the forms, so they always agree.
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
 * by name, so the entry stays true after it's renamed or deleted.
 */
export const activityFields = [
  "created",
  "title",
  "description",
  "status",
] as const;
export type ActivityField = (typeof activityFields)[number];

export type TaskKey = { prefix: string; number: number };

/** Reads a Task Key such as WEB-42, in capitals or not. Null if it isn't one. */
export function parseTaskKey(text: string): TaskKey | null {
  const match = /^([a-z]{2,5})-([1-9]\d{0,8})$/i.exec(text);
  return match && { prefix: match[1].toUpperCase(), number: Number(match[2]) };
}

export const formatTaskKey = ({ prefix, number }: TaskKey) =>
  `${prefix}-${number}`;
