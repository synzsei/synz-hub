import { and, asc, eq, inArray, sql } from "drizzle-orm";
import type { NodePgDatabase } from "drizzle-orm/node-postgres";

import { dayProblem } from "../../lib/days.ts";
import {
  type ActivityField,
  DELETED_USER,
  formatTaskKey,
  isOpen,
  parseTaskKey,
  priorities,
  type Priority,
  taskDescriptionProblem,
  taskTitleProblem,
} from "../../lib/task-rules.ts";
import { user } from "../db/auth-schema.ts";
import { getDatabase } from "../db/index.ts";
import { activityEntry, project, task, taskKey } from "../db/schema.ts";
import { checked, checkedChoice, checkedId, checkedText } from "./input.ts";
import {
  type Caller,
  keepMember,
  peopleIn,
  type Person,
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
import {
  boardOrder,
  bottomOf,
  currentKey,
  type Entry,
  isCurrentKey,
  lockProject,
  placeBetween,
  record,
} from "./task-changes.ts";

/** What a list of Tasks shows. */
export type TaskSummary = {
  key: string;
  title: string;
  statusId: string;
  /** Can be a Former Member if the Task is finished. */
  assignee: Person | null;
  priority: Priority;
  /** A calendar day, such as 2027-01-05. */
  dueDate: string | null;
};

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
  assignee: Person | null;
  priority: Priority;
  dueDate: string | null;
  project: ProjectSummary;
  /** What the Status can be changed to. */
  statuses: Status[];
  /** Whom it can be assigned to. */
  members: Person[];
};

export type ActivityEntry = {
  id: number;
  field: ActivityField;
  /** An Assignee is given by name here. */
  oldValue: string | null;
  newValue: string | null;
  /** Null once their account is deleted. */
  by: Person | null;
  at: string;
};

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
      assigneeId: task.assigneeId,
      priority: task.priority,
      dueDate: task.dueDate,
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

/** The person a Task is assigned to, to select from a query left-joined with `user`. */
const assignee = { userId: user.id, name: user.name };

/**
 * Runs a change to a Task while nobody else changes the Tasks of its Project,
 * or of the other Project if there is one.
 */
async function changeTask<T>(
  caller: Caller,
  linkName: string,
  key: string,
  change: (tx: Transaction, found: TaskRow, workspace: Workspace) => Promise<T>,
  otherProjectId?: string,
): Promise<T> {
  const workspace = await requireMember(caller, linkName);
  requireAction(workspace, "edit tasks");
  for (;;) {
    const { projectId } = await requireTask(workspace, key);
    const done = await getDatabase().transaction(async (tx) => {
      // Always in the same order, so two moves can't wait for each other.
      for (const id of [projectId, otherProjectId ?? projectId].sort()) {
        await lockProject(tx, id);
      }
      const found = await requireTask(workspace, key, tx);
      // It moved to another Project while waiting, so wait for that one.
      if (found.projectId !== projectId) return null;
      return { result: await change(tx, found, workspace) };
    });
    if (done) return done.result;
  }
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
      .select({
        key: currentKey,
        title: task.title,
        statusId: task.statusId,
        assignee,
        priority: task.priority,
        dueDate: task.dueDate,
      })
      .from(task)
      .innerJoin(taskKey, isCurrentKey)
      .leftJoin(user, eq(user.id, task.assigneeId))
      .where(eq(task.projectId, id))
      .orderBy(asc(boardOrder), asc(task.id)),
  ]);
  return { statuses, tasks };
}

/** Counts up the Project's Task numbers. None is ever used twice. */
async function nextNumber(tx: Transaction, projectId: string) {
  const [{ number }] = await tx
    .update(project)
    .set({ lastTaskNumber: sql`${project.lastTaskNumber} + 1` })
    .where(eq(project.id, projectId))
    .returning({ number: project.lastTaskNumber });
  return number;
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
    const number = await nextNumber(tx, projectId);
    const [{ id: statusId }] = await statusesOf(projectId, tx);
    const [{ id: taskId }] = await tx
      .insert(task)
      .values({
        workspaceId: workspace.id,
        projectId,
        statusId,
        title,
        description,
        boardOrder: (await bottomOf(tx, statusId))[0],
      })
      .returning({ id: task.id });
    await tx
      .insert(taskKey)
      .values({ workspaceId: workspace.id, prefix, number, taskId });
    await record(tx, caller, [{ taskId, field: "created" }]);
    return { key: formatTaskKey({ prefix, number }) };
  });
}

export async function getTask(
  caller: Caller,
  linkName: string,
  key: string,
): Promise<Task> {
  const workspace = await requireMember(caller, linkName);
  const { id, projectId, statusId, assigneeId, ...fields } = await requireTask(
    workspace,
    key,
  );
  const [[current], statuses, members] = await Promise.all([
    getDatabase()
      .select({
        key: currentKey,
        project: {
          name: project.name,
          prefix: project.prefix,
          color: project.color,
        },
        assignee,
      })
      .from(taskKey)
      .innerJoin(project, eq(project.id, projectId))
      .leftJoin(user, assigneeId ? eq(user.id, assigneeId) : sql`false`)
      .where(and(eq(taskKey.taskId, id), taskKey.isCurrent)),
    statusesOf(projectId),
    peopleIn(workspace.id),
  ]);
  const status = statuses.find((status) => status.id === statusId)!;
  return { ...current, ...fields, status, statuses, members };
}

type TaskInput = {
  title?: unknown;
  description?: unknown;
  statusId?: unknown;
  assigneeId?: unknown;
  priority?: unknown;
  dueDate?: unknown;
  /** Between which Tasks it goes in its Status, by their keys. See `Place`. */
  above?: unknown;
  below?: unknown;
};

/** A neighbour's Task Key, or null. One that doesn't exist is no problem. */
function checkedKey(input: unknown): string | null {
  if (input === null || input === undefined) return null;
  if (typeof input === "string" && parseTaskKey(input)) return input;
  throw new Refusal("invalid", "The request contains an invalid Task Key.");
}

/** Changes the fields that are sent, and leaves the others alone. */
export async function editTask(
  caller: Caller,
  linkName: string,
  key: string,
  input: TaskInput,
): Promise<void> {
  await changeTask(caller, linkName, key, async (tx, before, workspace) => {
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

    const statuses = await statusesOf(before.projectId, tx);
    const from = statuses.find(({ id }) => id === before.statusId)!;
    let to = from;
    if ("statusId" in input) {
      const chosen = statuses.find(({ id }) => id === input.statusId);
      if (!chosen) {
        throw new Refusal("invalid", "Choose one of the Project's Statuses.");
      }
      if (chosen !== from) {
        to = chosen;
        changes.statusId = to.id;
        entries.push({
          field: "status",
          oldValue: from.name,
          newValue: to.name,
        });
      }
    }

    if ("above" in input || "below" in input) {
      changes.boardOrder = await placeBetween(tx, to.id, before.id, {
        above: checkedKey(input.above),
        below: checkedKey(input.below),
      });
    } else if (to !== from) {
      [changes.boardOrder] = await bottomOf(tx, to.id);
    }

    let assigneeId = before.assigneeId;
    if ("assigneeId" in input && input.assigneeId !== before.assigneeId) {
      assigneeId =
        input.assigneeId === null ? null : checkedId(input.assigneeId);
      if (assigneeId && !(await keepMember(tx, workspace.id, assigneeId))) {
        throw new Refusal("invalid", "Choose someone who is a Member.");
      }
    } else if (assigneeId && !isOpen(from.category) && isOpen(to.category)) {
      // A finished Task can still name a Former Member. An open one can't.
      if (!(await keepMember(tx, workspace.id, assigneeId))) assigneeId = null;
    }
    if (assigneeId !== before.assigneeId) {
      changes.assigneeId = assigneeId;
      entries.push({
        field: "assignee",
        oldValue: before.assigneeId,
        newValue: assigneeId,
      });
    }

    if ("priority" in input) {
      const priority = checkedChoice(
        input.priority,
        priorities,
        "Choose one of the Priorities.",
      );
      if (priority !== before.priority) {
        changes.priority = priority;
        entries.push({
          field: "priority",
          oldValue: before.priority,
          newValue: priority,
        });
      }
    }
    if ("dueDate" in input) {
      const dueDate =
        input.dueDate === null ? null : checked(input.dueDate, dayProblem);
      if (dueDate !== before.dueDate) {
        changes.dueDate = dueDate;
        entries.push({
          field: "due date",
          oldValue: before.dueDate,
          newValue: dueDate,
        });
      }
    }

    if (Object.keys(changes).length === 0) return;
    // Board Order is about the board, so on its own it's no change to the Task.
    if (entries.length > 0) changes.updatedAt = new Date();
    await tx.update(task).set(changes).where(eq(task.id, before.id));
    await record(
      tx,
      caller,
      entries.map((entry) => ({ ...entry, taskId: before.id })),
    );
  });
}

/**
 * Moves a Task to another Project, where it gets a new key. It lands at the
 * bottom of the first Status in the same category.
 */
export async function moveTask(
  caller: Caller,
  linkName: string,
  key: string,
  input: { prefix?: unknown },
): Promise<{ key: string }> {
  const prefix = String(input.prefix);
  const workspace = await requireMember(caller, linkName);
  await requireTask(workspace, key);
  const { id: projectId } = await requireProject(workspace, prefix).catch(
    (error) => {
      if (!(error instanceof Refusal)) throw error;
      throw new Refusal("invalid", "Choose a Project in this Workspace.");
    },
  );

  return changeTask(
    caller,
    linkName,
    key,
    async (tx, before) => {
      if (projectId === before.projectId) {
        throw new Refusal("invalid", "The Task is already in that Project.");
      }
      const from = (await statusesOf(before.projectId, tx)).find(
        ({ id }) => id === before.statusId,
      )!;
      const to = (await statusesOf(projectId, tx)).find(
        ({ category }) => category === from.category,
      )!;

      const [old] = await tx
        .update(taskKey)
        .set({ isCurrent: false })
        .where(and(eq(taskKey.taskId, before.id), taskKey.isCurrent))
        .returning({ prefix: taskKey.prefix, number: taskKey.number });
      const number = await nextNumber(tx, projectId);
      await tx.insert(taskKey).values({
        workspaceId: workspace.id,
        prefix,
        number,
        taskId: before.id,
      });
      const [place] = await bottomOf(tx, to.id);
      await tx
        .update(task)
        .set({
          projectId,
          statusId: to.id,
          boardOrder: place,
          updatedAt: new Date(),
        })
        .where(eq(task.id, before.id));

      const newKey = formatTaskKey({ prefix, number });
      const entries: Entry[] = [
        { field: "project", oldValue: formatTaskKey(old), newValue: newKey },
      ];
      if (to.name !== from.name) {
        entries.push({
          field: "status",
          oldValue: from.name,
          newValue: to.name,
        });
      }
      await record(
        tx,
        caller,
        entries.map((entry) => ({ ...entry, taskId: before.id })),
      );
      return { key: newKey };
    },
    projectId,
  );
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
  const names = await namesOf(
    rows
      .filter(({ field }) => field === "assignee")
      .flatMap(({ oldValue, newValue }) => [oldValue, newValue]),
  );
  return rows.map((row) => ({
    ...row,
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
