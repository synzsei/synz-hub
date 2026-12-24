import {
  and,
  asc,
  type Column,
  desc,
  eq,
  inArray,
  isNull,
  ne,
  sql,
} from "drizzle-orm";
import { generateKeyBetween, generateNKeysBetween } from "fractional-indexing";

import { positionOf } from "../../lib/board.ts";
import { statusCategories } from "../../lib/project-rules.ts";
import { type ActivityField, isOpen } from "../../lib/task-rules.ts";
import { activityEntry, project, status, task, taskKey } from "../db/schema.ts";
import { type Caller, keepMember, type Transaction } from "./membership.ts";
import { Refusal } from "./refusal.ts";

// What changes to Tasks are made of. Each runs in the transaction of the change
// it's part of, and nothing outside the data layer uses them directly.

/**
 * Board Order. The keys must be compared as plain bytes, and databases differ
 * in how they sort text by default.
 */
export const boardOrder = sql`${task.boardOrder} collate "C"`;

/** The current Task Key, to select from a query joined with `task_key`. */
export const currentKey = sql<string>`${taskKey.prefix} || '-' || ${taskKey.number}`;
export const isCurrentKey = and(eq(taskKey.taskId, task.id), taskKey.isCurrent);

/** Leaves out Tasks in the Trash, also those whose Project is. */
export const isTaskKept = and(
  isNull(task.trashedAt),
  isNull(project.trashedAt),
);

/**
 * Waits for other changes to a Project's Tasks and Statuses, then keeps them
 * waiting. Without it, two Tasks could get the same place in Board Order.
 * Refuses if the Project is Archived or in the Trash.
 */
export const lockProject = (tx: Transaction, projectId: string) =>
  requireEditable(tx, projectId, "no key update");

/**
 * Refuses to change anything in an Archived Project, and otherwise keeps it
 * from being archived until this transaction is over.
 */
export async function requireEditable(
  tx: Transaction,
  projectId: string,
  lock: "share" | "no key update" = "share",
) {
  const [found] = await tx
    .select({
      name: project.name,
      archivedAt: project.archivedAt,
      trashedAt: project.trashedAt,
    })
    .from(project)
    .where(eq(project.id, projectId))
    .for(lock);
  if (!found || found.trashedAt) {
    throw new Refusal("not found", "Project not found.");
  }
  if (found.archivedAt) {
    throw new Refusal(
      "not allowed",
      `${found.name} is archived, so nothing in it can change. Restore it first.`,
    );
  }
}

/** A place in Board Order between two Tasks in the Status. */
export async function placeBetween(
  tx: Transaction,
  statusId: string,
  /** The Task that moves, which doesn't count if it's there already. */
  taskId: string,
  between: { above: string | null; below: string | null },
): Promise<string> {
  const others = await tx
    .select({ key: currentKey, boardOrder: task.boardOrder })
    .from(task)
    .innerJoin(taskKey, isCurrentKey)
    .where(and(eq(task.statusId, statusId), ne(task.id, taskId)))
    .orderBy(asc(boardOrder), asc(task.id));
  const position = positionOf(
    others.map(({ key }) => key),
    between,
  );
  return generateKeyBetween(
    others[position - 1]?.boardOrder ?? null,
    others[position]?.boardOrder ?? null,
  );
}

/** Places in Board Order below everything else in the Status, from the top. */
export async function bottomOf(
  tx: Transaction,
  statusId: string,
  count = 1,
): Promise<string[]> {
  const [last] = await tx
    .select({ boardOrder: task.boardOrder })
    .from(task)
    .where(eq(task.statusId, statusId))
    .orderBy(desc(boardOrder))
    .limit(1);
  return generateNKeysBetween(last?.boardOrder ?? null, null, count);
}

export type Entry = {
  field: ActivityField;
  oldValue?: string | null;
  newValue?: string | null;
};

/** Always in the same transaction as the change, so neither exists alone. */
export async function record(
  tx: Transaction,
  caller: Caller,
  entries: (Entry & { taskId: string })[],
) {
  if (entries.length === 0) return;
  await tx
    .insert(activityEntry)
    .values(entries.map((entry) => ({ ...entry, userId: caller.id })));
}

/** Moves Tasks from one Status to the bottom of another, in this order. */
export async function moveToBottom(
  tx: Transaction,
  caller: Caller,
  tasks: { id: string }[],
  from: { name: string },
  to: { id: string; name: string },
): Promise<void> {
  if (tasks.length === 0) return;
  const places = await bottomOf(tx, to.id, tasks.length);
  const taskIds = tasks.map(({ id }) => id);
  await tx.execute(sql`
    update ${task} set
      status_id = ${to.id}, board_order = moved.place, updated_at = now()
    from unnest(
      ${sql.param(taskIds)}::uuid[], ${sql.param(places)}::text[]
    ) as moved(id, place)
    where ${task.id} = moved.id
  `);
  await record(
    tx,
    caller,
    taskIds.map((taskId) => ({
      taskId,
      field: "status",
      oldValue: from.name,
      newValue: to.name,
    })),
  );
}

/** Whether a Task is under a Status that means it isn't finished. */
const isOpenTask = sql`${task.statusId} in (
  select ${status.id} from ${status}
  where ${inArray(status.category, statusCategories.filter(isOpen))}
)`;

/**
 * Counts someone's open Tasks, for use inside a query about Members. Those in
 * the Trash don't count.
 */
export const countOpenTasks = (workspaceId: Column, userId: Column) =>
  sql<number>`(
    select count(*)::int
    from ${task} join ${project} on ${eq(project.id, task.projectId)}
    where ${isTaskKept}
      and ${eq(task.workspaceId, workspaceId)}
      and ${eq(task.assigneeId, userId)}
      and ${isOpenTask}
  )`;

/**
 * Takes a Former Member's open Tasks from them, also those in the Trash.
 * Finished ones keep the name.
 */
export async function unassignOpenTasks(
  tx: Transaction,
  caller: Caller,
  workspaceId: string,
  userId: string,
): Promise<void> {
  const unassigned = await tx
    .update(task)
    .set({ assigneeId: null, updatedAt: new Date() })
    .where(
      and(
        eq(task.workspaceId, workspaceId),
        eq(task.assigneeId, userId),
        isOpenTask,
      ),
    )
    .returning({ id: task.id });
  await record(
    tx,
    caller,
    unassigned.map(({ id: taskId }) => ({
      taskId,
      field: "assignee",
      oldValue: userId,
      newValue: null,
    })),
  );
}

/**
 * Unassigns Former Members from the Tasks under a Status, for when that means
 * the Tasks are open again. Only finished Tasks can name a Former Member.
 */
export async function dropFormerMembers(
  tx: Transaction,
  caller: Caller,
  workspaceId: string,
  statusId: string,
): Promise<void> {
  const assignees = await tx
    .selectDistinct({ userId: task.assigneeId })
    .from(task)
    .where(eq(task.statusId, statusId))
    .orderBy(task.assigneeId);
  for (const { userId } of assignees) {
    if (!userId || (await keepMember(tx, workspaceId, userId))) continue;
    await unassignOpenTasks(tx, caller, workspaceId, userId);
  }
}
