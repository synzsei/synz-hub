import { asc, eq, inArray } from "drizzle-orm";

import { type ActivityField, DELETED_USER } from "../../lib/task-rules.ts";
import { user } from "../db/auth-schema.ts";
import { getDatabase } from "../db/index.ts";
import { activityEntry, comment } from "../db/schema.ts";
import { type Caller, type Person, requireMember } from "./membership.ts";
import { requireTask } from "./tasks.ts";

type Moment = {
  /** Null once their account is deleted. */
  by: Person | null;
  at: string;
};

export type Comment = Moment & {
  kind: "comment";
  id: string;
  /** Markdown. */
  text: string;
  isEdited: boolean;
};

export type ActivityEntry = Moment & {
  kind: "activity";
  id: number;
  field: ActivityField;
  /** An Assignee is given by name here. */
  oldValue: string | null;
  newValue: string | null;
};

export type TimelineItem = Comment | ActivityEntry;

/** The person to select from a query left-joined with `user`. */
const by = { userId: user.id, name: user.name };

/** A Task's Comments and what happened to it, oldest first. */
export async function listTimeline(
  caller: Caller,
  linkName: string,
  key: string,
): Promise<TimelineItem[]> {
  const workspace = await requireMember(caller, linkName);
  const { id } = await requireTask(workspace, key);
  const [activity, comments] = await Promise.all([
    activityOf(id),
    commentsOn(id),
  ]);
  // Each list is in order already, and sorting keeps that where times are equal.
  return [...activity, ...comments].sort((a, b) => a.at.localeCompare(b.at));
}

async function commentsOn(taskId: string): Promise<Comment[]> {
  const rows = await getDatabase()
    .select({
      id: comment.id,
      text: comment.text,
      by,
      at: comment.createdAt,
      editedAt: comment.editedAt,
    })
    .from(comment)
    .leftJoin(user, eq(user.id, comment.authorId))
    .where(eq(comment.taskId, taskId))
    .orderBy(asc(comment.createdAt), asc(comment.id));
  return rows.map(({ at, editedAt, ...row }) => ({
    ...row,
    kind: "comment",
    at: at.toISOString(),
    isEdited: editedAt !== null,
  }));
}

async function activityOf(taskId: string): Promise<ActivityEntry[]> {
  const rows = await getDatabase()
    .select({
      id: activityEntry.id,
      field: activityEntry.field,
      oldValue: activityEntry.oldValue,
      newValue: activityEntry.newValue,
      by,
      at: activityEntry.createdAt,
    })
    .from(activityEntry)
    .leftJoin(user, eq(user.id, activityEntry.userId))
    .where(eq(activityEntry.taskId, taskId))
    .orderBy(asc(activityEntry.id));
  const names = await namesOf(
    rows
      .filter(({ field }) => field === "assignee")
      .flatMap(({ oldValue, newValue }) => [oldValue, newValue]),
  );
  return rows.map((row) => ({
    ...row,
    kind: "activity",
    ...(row.field === "assignee" && {
      oldValue: names(row.oldValue),
      newValue: names(row.newValue),
    }),
    at: row.at.toISOString(),
  }));
}

/** Looks up Users by id. Those who deleted their account have no name left. */
async function namesOf(ids: (string | null)[]) {
  const known = ids.filter((id) => id !== null);
  const users =
    known.length === 0
      ? []
      : await getDatabase()
          .select({ id: user.id, name: user.name })
          .from(user)
          .where(inArray(user.id, known));
  const names = new Map(users.map(({ id, name }) => [id, name]));
  return (id: string | null) => id && (names.get(id) ?? DELETED_USER);
}
