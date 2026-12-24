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

/** Better Auth has Roles of its own, so anything but our three is refused. */
export function checkedRole(input: unknown): Role {
  const role = roles.find((role) => role === input);
  if (!role)
    throw new Refusal("invalid", "Choose Owner, Admin or Contributor.");
  return role;
}

/** The database refuses to compare an id with text that couldn't be one. */
export function isId(value: string): boolean {
  return /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(value);
}
