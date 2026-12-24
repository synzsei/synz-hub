import { and, type Column, desc, eq, inArray, sql } from "drizzle-orm";
import { generateNKeysBetween } from "fractional-indexing";

import { statusCategories } from "../../lib/project-rules.ts";
import { type ActivityField, isOpen } from "../../lib/task-rules.ts";
import { activityEntry, project, status, task } from "../db/schema.ts";
import { type Caller, keepMember, type Transaction } from "./membership.ts";

// What changes to Tasks are made of. Each runs in the transaction of the change
// it's part of, and nothing outside the data layer uses them directly.

/**
 * Board Order. The keys must be compared as plain bytes, and databases differ
 * in how they sort text by default.
 */
export const boardOrder = sql`${task.boardOrder} collate "C"`;

/**
 * Waits for other changes to a Project's Tasks and Statuses, then keeps them
 * waiting. Without it, two Tasks could get the same place in Board Order.
 */
export async function lockProject(tx: Transaction, projectId: string) {
  await tx
    .select({ id: project.id })
    .from(project)
    .where(eq(project.id, projectId))
    .for("no key update");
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

/** Whether a Task is under a Status that means it isn't finished. */
const isOpenTask = sql`${task.statusId} in (
  select ${status.id} from ${status}
  where ${inArray(status.category, statusCategories.filter(isOpen))}
)`;

/** Counts someone's open Tasks, for use inside a query about Members. */
export const countOpenTasks = (workspaceId: Column, userId: Column) =>
  sql<number>`(
    select count(*)::int from ${task}
    where ${eq(task.workspaceId, workspaceId)}
      and ${eq(task.assigneeId, userId)}
      and ${isOpenTask}
  )`;

/** Takes a Former Member's open Tasks from them. Finished ones keep the name. */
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
