import { and, asc, desc, eq, sql } from "drizzle-orm";
import type { NodePgDatabase } from "drizzle-orm/node-postgres";
import { generateKeyBetween } from "fractional-indexing";

import {
  type ActivityField,
  formatTaskKey,
  parseTaskKey,
  taskDescriptionProblem,
  taskTitleProblem,
} from "../../lib/task-rules.ts";
import { user } from "../db/auth-schema.ts";
import { getDatabase } from "../db/index.ts";
import { activityEntry, project, task, taskKey } from "../db/schema.ts";
import { checked, checkedText } from "./input.ts";
import {
  type Caller,
  requireAction,
  requireMember,
  type Transaction,
  type Workspace,
} from "./membership.ts";
import {
  type ProjectSummary,
  requireProject,
  type Status,
  statusesOf,
} from "./projects.ts";
import { Refusal } from "./refusal.ts";

/** What a list of Tasks shows. */
export type TaskSummary = { key: string; title: string; statusId: string };

export type TaskList = {
  /** In the order of the Project's workflow. */
  statuses: Status[];
  /** In Board Order within each Status. */
  tasks: TaskSummary[];
};

export type Task = {
  /** The current one, even if it was opened by an old one. */
  key: string;
  title: string;
  description: string;
  status: Status;
  project: ProjectSummary;
  /** What the Status can be changed to. */
  statuses: Status[];
};

export type ActivityEntry = {
  id: number;
  field: ActivityField;
  oldValue: string | null;
  newValue: string | null;
  /** Null once their account is deleted. */
  by: { userId: string; name: string } | null;
  at: string;
};

/**
 * Board Order. The keys must be compared as plain bytes, and databases differ
 * in how they sort text by default.
 */
const boardOrder = sql`${task.boardOrder} collate "C"`;

/** The current Task Key, to select from a query joined with `task_key`. */
const currentKey = sql<string>`${taskKey.prefix} || '-' || ${taskKey.number}`;
const isCurrentKey = and(eq(taskKey.taskId, task.id), taskKey.isCurrent);

/** Finds a Task of this Workspace by any key it has had, or refuses. */
async function requireTask(
  workspace: Workspace,
  key: string,
  db: NodePgDatabase | Transaction = getDatabase(),
) {
  const notFound = new Refusal("not found", "Task not found.");
  const parsed = parseTaskKey(key);
  if (!parsed) throw notFound;
  const [found] = await db
    .select({
      id: task.id,
      projectId: task.projectId,
      statusId: task.statusId,
      title: task.title,
      description: task.description,
    })
    .from(taskKey)
    .innerJoin(task, eq(task.id, taskKey.taskId))
    .where(
      and(
        eq(taskKey.workspaceId, workspace.id),
        eq(taskKey.prefix, parsed.prefix),
        eq(taskKey.number, parsed.number),
      ),
    );
  if (!found) throw notFound;
  return found;
}

type TaskRow = Awaited<ReturnType<typeof requireTask>>;

/**
 * Waits for other changes to a Project's Tasks and Statuses, then keeps them
 * waiting. Without it, two Tasks could get the same place in Board Order.
 */
async function lockProject(tx: Transaction, projectId: string) {
  await tx
    .select({ id: project.id })
    .from(project)
    .where(eq(project.id, projectId))
    .for("no key update");
}

/** Runs a change to a Task while nobody else changes its Project's Tasks. */
async function changeTask(
  caller: Caller,
  linkName: string,
  key: string,
  change: (tx: Transaction, found: TaskRow) => Promise<void>,
): Promise<void> {
  const workspace = await requireMember(caller, linkName);
  requireAction(workspace, "edit tasks");
  await getDatabase().transaction(async (tx) => {
    let found = await requireTask(workspace, key, tx);
    for (;;) {
      await lockProject(tx, found.projectId);
      const now = await requireTask(workspace, key, tx);
      if (now.projectId === found.projectId) return change(tx, now);
      // It moved to another Project while waiting, so wait for that one.
      found = now;
    }
  });
}

/** A place in Board Order below everything else in the Status. */
async function bottomOf(tx: Transaction, statusId: string): Promise<string> {
  const [last] = await tx
    .select({ boardOrder: task.boardOrder })
    .from(task)
    .where(eq(task.statusId, statusId))
    .orderBy(desc(boardOrder))
    .limit(1);
  return generateKeyBetween(last?.boardOrder ?? null, null);
}

type Entry = {
  field: ActivityField;
  oldValue?: string | null;
  newValue?: string | null;
};

/** Always in the same transaction as the change, so neither exists alone. */
async function record(
  tx: Transaction,
  caller: Caller,
  taskId: string,
  entries: Entry[],
) {
  if (entries.length === 0) return;
  await tx
    .insert(activityEntry)
    .values(entries.map((entry) => ({ ...entry, taskId, userId: caller.id })));
}

/** A Project's Tasks and the Statuses they're under. */
export async function listTasks(
  caller: Caller,
  linkName: string,
  prefix: string,
): Promise<TaskList> {
  const workspace = await requireMember(caller, linkName);
  const { id } = await requireProject(workspace, prefix);
  const [statuses, tasks] = await Promise.all([
    statusesOf(id),
    getDatabase()
      .select({ key: currentKey, title: task.title, statusId: task.statusId })
      .from(task)
      .innerJoin(taskKey, isCurrentKey)
      .where(eq(task.projectId, id))
      .orderBy(asc(boardOrder), asc(task.id)),
  ]);
  return { statuses, tasks };
}

/** Creates a Task at the bottom of the Project's first Status. */
export async function createTask(
  caller: Caller,
  linkName: string,
  prefix: string,
  input: { title?: unknown; description?: unknown },
): Promise<{ key: string }> {
  const workspace = await requireMember(caller, linkName);
  requireAction(workspace, "edit tasks");
  const { id: projectId } = await requireProject(workspace, prefix);
  const title = checked(input.title, taskTitleProblem);
  const description =
    input.description === undefined
      ? ""
      : checkedText(input.description, taskDescriptionProblem);

  return getDatabase().transaction(async (tx) => {
    // Also makes others who create a Task here wait, like `lockProject`.
    const [{ number }] = await tx
      .update(project)
      .set({ lastTaskNumber: sql`${project.lastTaskNumber} + 1` })
      .where(eq(project.id, projectId))
      .returning({ number: project.lastTaskNumber });
    const [{ id: statusId }] = await statusesOf(projectId, tx);
    const [{ id: taskId }] = await tx
      .insert(task)
      .values({
        workspaceId: workspace.id,
        projectId,
        statusId,
        title,
        description,
        boardOrder: await bottomOf(tx, statusId),
      })
      .returning({ id: task.id });
    await tx
      .insert(taskKey)
      .values({ workspaceId: workspace.id, prefix, number, taskId });
    await record(tx, caller, taskId, [{ field: "created" }]);
    return { key: formatTaskKey({ prefix, number }) };
  });
}

export async function getTask(
  caller: Caller,
  linkName: string,
  key: string,
): Promise<Task> {
  const workspace = await requireMember(caller, linkName);
  const { id, projectId, title, description, statusId } = await requireTask(
    workspace,
    key,
  );
  const [[current], statuses] = await Promise.all([
    getDatabase()
      .select({
        key: currentKey,
        project: {
          name: project.name,
          prefix: project.prefix,
          color: project.color,
        },
      })
      .from(taskKey)
      .innerJoin(project, eq(project.id, projectId))
      .where(and(eq(taskKey.taskId, id), taskKey.isCurrent)),
    statusesOf(projectId),
  ]);
  const status = statuses.find((status) => status.id === statusId)!;
  return { ...current, title, description, status, statuses };
}

/** Changes the fields that are sent, and leaves the others alone. */
export async function editTask(
  caller: Caller,
  linkName: string,
  key: string,
  input: { title?: unknown; description?: unknown; statusId?: unknown },
): Promise<void> {
  await changeTask(caller, linkName, key, async (tx, before) => {
    const changes: Partial<typeof task.$inferInsert> = {};
    const entries: Entry[] = [];

    if ("title" in input) {
      const title = checked(input.title, taskTitleProblem);
      if (title !== before.title) {
        changes.title = title;
        entries.push({
          field: "title",
          oldValue: before.title,
          newValue: title,
        });
      }
    }
    if ("description" in input) {
      const description = checkedText(
        input.description,
        taskDescriptionProblem,
      );
      if (description !== before.description) {
        changes.description = description;
        entries.push({ field: "description" });
      }
    }
    if ("statusId" in input) {
      const statuses = await statusesOf(before.projectId, tx);
      const from = statuses.find(({ id }) => id === before.statusId)!;
      const to = statuses.find(({ id }) => id === input.statusId);
      if (!to) {
        throw new Refusal("invalid", "Choose one of the Project's Statuses.");
      }
      if (to !== from) {
        changes.statusId = to.id;
        changes.boardOrder = await bottomOf(tx, to.id);
        entries.push({
          field: "status",
          oldValue: from.name,
          newValue: to.name,
        });
      }
    }

    if (entries.length === 0) return;
    await tx
      .update(task)
      .set({ ...changes, updatedAt: new Date() })
      .where(eq(task.id, before.id));
    await record(tx, caller, before.id, entries);
  });
}

/** What happened to a Task, oldest first. */
export async function listActivity(
  caller: Caller,
  linkName: string,
  key: string,
): Promise<ActivityEntry[]> {
  const workspace = await requireMember(caller, linkName);
  const { id } = await requireTask(workspace, key);
  const rows = await getDatabase()
    .select({
      id: activityEntry.id,
      field: activityEntry.field,
      oldValue: activityEntry.oldValue,
      newValue: activityEntry.newValue,
      by: { userId: user.id, name: user.name },
      at: activityEntry.createdAt,
    })
    .from(activityEntry)
    .leftJoin(user, eq(user.id, activityEntry.userId))
    .where(eq(activityEntry.taskId, id))
    .orderBy(asc(activityEntry.id));
  return rows.map((row) => ({ ...row, at: row.at.toISOString() }));
}
