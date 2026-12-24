import { and, eq, inArray } from "drizzle-orm";

import { mentionedIn } from "../../lib/mentions.ts";
import { member, user } from "../db/auth-schema.ts";
import { getDatabase } from "../db/index.ts";
import type { Person, Transaction, Workspace } from "./membership.ts";
import { Refusal } from "./refusal.ts";

/**
 * The ids of the Members who are newly mentioned in a text. Refuses anyone who
 * isn't a Member, unless the text mentioned them before. They stay Members until
 * this transaction is over. Call it before changing the Task, because removing a
 * Member changes their Tasks after that, and the two would wait for each other.
 */
export async function newMentions(
  tx: Transaction,
  workspace: Workspace,
  text: string,
  before = "",
): Promise<string[]> {
  const old = new Set(mentionedIn(before));
  const added = mentionedIn(text).filter((id) => !old.has(id));
  if (added.length === 0) return [];
  const members = await tx
    .select({ userId: member.userId })
    .from(member)
    .where(
      and(
        eq(member.organizationId, workspace.id),
        inArray(member.userId, added),
      ),
    )
    .orderBy(member.userId)
    .for("key share");
  if (members.length < added.length) {
    throw new Refusal("invalid", "You can only mention current Members.");
  }
  return added;
}

/**
 * Looks up Users by id. Those who deleted their account are left out. Only for
 * ids that were saved in the caller's own Workspace.
 */
export async function usersById(ids: string[]): Promise<Map<string, Person>> {
  if (ids.length === 0) return new Map();
  const users = await getDatabase()
    .select({ userId: user.id, name: user.name })
    .from(user)
    .where(inArray(user.id, [...new Set(ids)]));
  return new Map(users.map((person) => [person.userId, person]));
}

/** Those mentioned in a text, for showing their current names. */
export const peopleMentioned = (
  text: string,
  users: Map<string, Person>,
): Person[] => mentionedIn(text).flatMap((id) => users.get(id) ?? []);
