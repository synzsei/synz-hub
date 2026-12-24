import { type Role, roles } from "../../lib/permissions.ts";
import { Refusal } from "./refusal.ts";

/** Refuses input that breaks a rule. Anything but text counts as empty. */
export function checked(
  input: unknown,
  findProblem: (text: string) => string | null,
): string {
  const text = typeof input === "string" ? input.trim() : "";
  const problem = findProblem(text);
  if (problem) throw new Refusal("invalid", problem);
  return text;
}

/**
 * Refuses input that isn't text, unlike `checked`, since this text may be empty
 * on purpose. Keeps its spaces and lines.
 */
export function checkedText(
  input: unknown,
  findProblem: (text: string) => string | null,
): string {
  if (typeof input !== "string" || input.includes("\0")) {
    throw new Refusal("invalid", "The text contains invalid characters.");
  }
  const problem = findProblem(input);
  if (problem) throw new Refusal("invalid", problem);
  return input;
}

/** Refuses anything that isn't one of the choices. */
export function checkedChoice<Choice extends string>(
  input: unknown,
  choices: readonly Choice[],
  problem: string,
): Choice {
  const choice = choices.find((choice) => choice === input);
  if (!choice) throw new Refusal("invalid", problem);
  return choice;
}

/** Better Auth has Roles of its own, so anything but our three is refused. */
export const checkedRole = (input: unknown): Role =>
  checkedChoice(input, roles, "Choose Owner, Admin or Contributor.");

/** Refuses what couldn't be an id. It may still not exist. */
export function checkedId(input: unknown): string {
  if (typeof input === "string" && isId(input)) return input.toLowerCase();
  throw new Refusal("invalid", "The request contains an invalid id.");
}

/** The database refuses to compare an id with text that couldn't be one. */
export function isId(value: string): boolean {
  return /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(value);
}
