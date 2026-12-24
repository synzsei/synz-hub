import { and, eq, isNull, lt, lte, sql } from "drizzle-orm";

import { can } from "../../lib/permissions.ts";
import { isOpen } from "../../lib/task-rules.ts";
import { TRASH_DAYS } from "../../lib/trash-rules.ts";
import { user } from "../db/auth-schema.ts";
import { getDatabase } from "../db/index.ts";
import { project, task, taskKey } from "../db/schema.ts";
import {
  type Caller,
  keepMember,
  type Person,
  requireAction,
  requireMember,
  type Transaction,
  type Workspace,
} from "./membership.ts";
import {
  type ProjectSummary,
  projectSummary,
  requireProject,
  statusesOf,
} from "./projects.ts";
import { Refusal } from "./refusal.ts";
import {
  currentKey,
  isCurrentKey,
  lockProject,
  moveToBottom,
  record,
} from "./task-changes.ts";
import { changeTask } from "./tasks.ts";

type Trashed = {
  trashedAt: string;
  /** Who put it there. Null once their account is deleted. */
  by: Person | null;
  /** When it will be gone for good. */
  goneAt: string;
};

export type TrashItem = Trashed &
  (
    | {
        kind: "project";
        project: ProjectSummary;
        /** How many Tasks went with it. */
        taskCount: number;
      }
    | {
        kind: "task";
        key: string;
        title: string;
        project: ProjectSummary;
        /** Why it can't be restored, if it can't. */
        blockedBy: "trash" | "archive" | null;
      }
  );

const DAY = 24 * 60 * 60 * 1000;
const goneAt = (trashedAt: Date) =>
  new Date(trashedAt.getTime() + TRASH_DAYS * DAY);
/** Whatever went into the Trash before this is gone. */
const oldest = (now = new Date()) => new Date(now.getTime() - TRASH_DAYS * DAY);

/** Moves a Task to the Trash. */
export async function trashTask(
  caller: Caller,
  linkName: string,
  key: string,
): Promise<void> {
  await changeTask(caller, linkName, key, async (tx, { id }) => {
    await tx
      .update(task)
      .set({ trashedAt: new Date(), trashedById: caller.id })
      .where(eq(task.id, id));
  });
}

/** Moves a Project to the Trash, and its Tasks with it. */
export async function trashProject(
  caller: Caller,
  linkName: string,
  prefix: string,
): Promise<void> {
  const workspace = await requireProjectTrasher(caller, linkName);
  const { id } = await requireProject(workspace, prefix);
  // Only once, so that the first one to do it is the one who's shown.
  await getDatabase()
    .update(project)
    .set({ trashedAt: new Date(), trashedById: caller.id })
    .where(and(eq(project.id, id), isNull(project.trashedAt)));
}

async function requireProjectTrasher(caller: Caller, linkName: string) {
  const workspace = await requireMember(caller, linkName);
  if (!can(workspace.role, "trash projects")) {
    throw new Refusal(
      "not allowed",
      "Only Admins and Owners can trash and restore Projects, and empty the Trash.",
    );
  }
  return workspace;
}

/** What's in the Workspace's Trash, newest first. */
export async function listTrash(
  caller: Caller,
  linkName: string,
): Promise<TrashItem[]> {
  const workspace = await requireMember(caller, linkName);
  const db = getDatabase();
  const by = { userId: user.id, name: user.name };
  const [projects, tasks] = await Promise.all([
    db
      .select({
        project: projectSummary,
        trashedAt: project.trashedAt,
        by,
        taskCount: sql<number>`(
          select count(*)::int from ${task}
          where ${eq(task.projectId, project.id)} and ${isNull(task.trashedAt)}
        )`,
      })
      .from(project)
      .leftJoin(user, eq(user.id, project.trashedById))
      .where(
        and(
          eq(project.workspaceId, workspace.id),
          sql`${project.trashedAt} > ${oldest()}`,
        ),
      ),
    db
      .select({
        key: currentKey,
        title: task.title,
        project: projectSummary,
        projectTrashedAt: project.trashedAt,
        trashedAt: task.trashedAt,
        by,
      })
      .from(task)
      .innerJoin(taskKey, isCurrentKey)
      .innerJoin(project, eq(project.id, task.projectId))
      .leftJoin(user, eq(user.id, task.trashedById))
      .where(
        and(
          eq(task.workspaceId, workspace.id),
          sql`${task.trashedAt} > ${oldest()}`,
        ),
      ),
  ]);
  const times = (trashedAt: Date | null) => ({
    trashedAt: trashedAt!.toISOString(),
    goneAt: goneAt(trashedAt!).toISOString(),
  });
  const items: TrashItem[] = [
    ...projects.map((item) => ({
      kind: "project" as const,
      ...item,
      ...times(item.trashedAt),
    })),
    ...tasks.map(({ projectTrashedAt, ...item }) => ({
      kind: "task" as const,
      ...item,
      ...times(item.trashedAt),
      blockedBy: projectTrashedAt
        ? ("trash" as const)
        : item.project.isArchived
          ? ("archive" as const)
          : null,
    })),
  ];
  return items.sort((a, b) => b.trashedAt.localeCompare(a.trashedAt));
}

/** Brings back a Project, with the Tasks that went with it. */
export async function restoreProject(
  caller: Caller,
  linkName: string,
  prefix: string,
): Promise<void> {
  const workspace = await requireProjectTrasher(caller, linkName);
  const [restored] = await getDatabase()
    .update(project)
    .set({ trashedAt: null, trashedById: null })
    .where(
      and(
        eq(project.workspaceId, workspace.id),
        eq(project.prefix, prefix),
        sql`${project.trashedAt} > ${oldest()}`,
      ),
    )
    .returning({ id: project.id });
  if (!restored) throw notInTrash();
}

/**
 * Brings back a Task. If its Status was deleted meanwhile, it goes to the first
 * one of the same category.
 */
export async function restoreTask(
  caller: Caller,
  linkName: string,
  key: string,
): Promise<void> {
  const workspace = await requireMember(caller, linkName);
  requireAction(workspace, "edit tasks");
  const { projectId } = await requireTrashed(workspace, key);
  await getDatabase().transaction(async (tx) => {
    await lockProject(tx, projectId).catch((error) => {
      if (error instanceof Refusal && error.reason === "not found") {
        throw new Refusal(
          "not allowed",
          "Its Project is in the Trash too. Restore that first.",
        );
      }
      throw error;
    });
    // Someone else may have restored it while this waited.
    const { id, lostCategory, statusId, assigneeId } = await requireTrashed(
      workspace,
      key,
      tx,
    );
    const statuses = await statusesOf(projectId, tx);
    const waiting = statuses.find((status) => status.id === statusId)!;
    const landing =
      statuses.find(({ category }) => category === lostCategory) ?? waiting;
    // They may have left while it waited in a Status for finished Tasks.
    const isLeft =
      isOpen(landing.category) &&
      assigneeId !== null &&
      !(await keepMember(tx, workspace.id, assigneeId));
    if (landing !== waiting) {
      await moveToBottom(tx, caller, [{ id }], waiting, landing);
    }
    if (isLeft) {
      await record(tx, caller, [
        { taskId: id, field: "assignee", oldValue: assigneeId, newValue: null },
      ]);
    }
    await tx
      .update(task)
      .set({
        trashedAt: null,
        trashedById: null,
        lostCategory: null,
        ...(isLeft && { assigneeId: null }),
      })
      .where(eq(task.id, id));
  });
}

const notInTrash = () => new Refusal("not found", "That isn't in the Trash.");

/** Finds a Task in the Trash by its current key, or refuses. */
async function requireTrashed(
  workspace: Workspace,
  key: string,
  db: ReturnType<typeof getDatabase> | Transaction = getDatabase(),
) {
  const [found] = await db
    .select({
      id: task.id,
      projectId: task.projectId,
      lostCategory: task.lostCategory,
      statusId: task.statusId,
      assigneeId: task.assigneeId,
    })
    .from(task)
    .innerJoin(taskKey, isCurrentKey)
    .where(
      and(
        eq(task.workspaceId, workspace.id),
        eq(currentKey, key),
        sql`${task.trashedAt} > ${oldest()}`,
      ),
    );
  if (!found) throw notInTrash();
  return found;
}

/**
 * Deletes everything in the Trash for good, up to the newest item the caller
 * saw. Something that arrived since then stays.
 */
export async function emptyTrash(
  caller: Caller,
  linkName: string,
  input: { upTo?: unknown },
): Promise<void> {
  const workspace = await requireProjectTrasher(caller, linkName);
  const upTo = new Date(typeof input.upTo === "string" ? input.upTo : NaN);
  if (Number.isNaN(upTo.getTime())) {
    throw new Refusal("invalid", "The request must say up to when.");
  }
  // The browser knows times to the millisecond, and the database more exactly.
  const until = new Date(upTo.getTime() + 1);
  await getDatabase().transaction(async (tx) => {
    // The numbers in Task Keys and the prefixes stay used.
    await tx
      .delete(project)
      .where(
        and(
          eq(project.workspaceId, workspace.id),
          lt(project.trashedAt, until),
        ),
      );
    await tx
      .delete(task)
      .where(
        and(eq(task.workspaceId, workspace.id), lt(task.trashedAt, until)),
      );
  });
}

/**
 * Deletes what has been in any Workspace's Trash for 30 days. For the daily job.
 * Doing it twice, or at any time, does no harm: until then nothing is deleted.
 */
export async function deleteOldTrash(now = new Date()): Promise<void> {
  const db = getDatabase();
  await db.delete(project).where(lte(project.trashedAt, oldest(now)));
  await db.delete(task).where(lte(task.trashedAt, oldest(now)));
}
