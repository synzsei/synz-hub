import { and, count, desc, eq, isNull, lte } from "drizzle-orm";

import type { NotificationReason } from "../../lib/notification-rules.ts";
import { user } from "../db/auth-schema.ts";
import { getDatabase } from "../db/index.ts";
import { notification, project, task, taskKey } from "../db/schema.ts";
import {
  type Caller,
  keepMember,
  type Person,
  requireMember,
  type Transaction,
  type Workspace,
} from "./membership.ts";
import { Refusal } from "./refusal.ts";
import { currentKey, isCurrentKey, isTaskKept } from "./task-changes.ts";

export type Notification = {
  id: number;
  reason: NotificationReason;
  /** Who caused it. Null once their account is deleted. */
  by: Person | null;
  task: { key: string; title: string };
  /** The Comment to show, if it's about one. */
  commentId: string | null;
  at: string;
  isRead: boolean;
};

/** Older ones stay in the database, but the Inbox doesn't show them. */
const INBOX_LENGTH = 200;

/**
 * Tells Members about something the caller did to a Task. Nobody is told about
 * their own actions, Former Members aren't told anything, and everyone else
 * once, for the first reason given. Part of the transaction of that action.
 */
export async function notify(
  tx: Transaction,
  caller: Caller,
  about: { workspaceId: string; taskId: string; commentId?: string },
  recipients: { userId: string | null; reason: NotificationReason }[],
): Promise<void> {
  const told = new Set([caller.id]);
  for (const { userId, reason } of recipients) {
    if (!userId || told.has(userId)) continue;
    told.add(userId);
    if (!(await keepMember(tx, about.workspaceId, userId))) continue;
    await tx
      .insert(notification)
      .values({ ...about, recipientId: userId, actorId: caller.id, reason });
  }
}

/** The caller's own Notifications in a Workspace. */
const inboxOf = (caller: Caller, workspace: Workspace) =>
  and(
    eq(notification.recipientId, caller.id),
    eq(notification.workspaceId, workspace.id),
  );

/** The caller's Inbox in this Workspace, newest first. */
export async function listNotifications(
  caller: Caller,
  linkName: string,
): Promise<Notification[]> {
  const workspace = await requireMember(caller, linkName);
  const rows = await getDatabase()
    .select({
      id: notification.id,
      reason: notification.reason,
      by: { userId: user.id, name: user.name },
      task: { key: currentKey, title: task.title },
      commentId: notification.commentId,
      at: notification.createdAt,
      readAt: notification.readAt,
    })
    .from(notification)
    .innerJoin(task, eq(task.id, notification.taskId))
    .innerJoin(project, eq(project.id, task.projectId))
    .innerJoin(taskKey, isCurrentKey)
    .leftJoin(user, eq(user.id, notification.actorId))
    .where(and(inboxOf(caller, workspace), isTaskKept))
    .orderBy(desc(notification.id))
    .limit(INBOX_LENGTH);
  return rows.map(({ at, readAt, ...row }) => ({
    ...row,
    at: at.toISOString(),
    isRead: readAt !== null,
  }));
}

export async function countUnread(
  caller: Caller,
  linkName: string,
): Promise<number> {
  const workspace = await requireMember(caller, linkName);
  const [{ unread }] = await getDatabase()
    .select({ unread: count() })
    .from(notification)
    .innerJoin(task, eq(task.id, notification.taskId))
    .innerJoin(project, eq(project.id, task.projectId))
    .where(
      and(inboxOf(caller, workspace), isNull(notification.readAt), isTaskKept),
    );
  return unread;
}

/** Marks one of the caller's Notifications as read. */
export async function markRead(
  caller: Caller,
  linkName: string,
  notificationId: string,
): Promise<void> {
  const workspace = await requireMember(caller, linkName);
  const id = checkedNumber(notificationId);
  const [found] = await getDatabase()
    .select({ readAt: notification.readAt })
    .from(notification)
    .where(and(inboxOf(caller, workspace), eq(notification.id, id)));
  if (!found) throw new Refusal("not found", "Notification not found.");
  await markAsRead(caller, workspace, eq(notification.id, id));
}

/**
 * Marks the caller's Notifications as read, up to the newest one that they saw.
 * One that arrived since then stays unread.
 */
export async function markAllRead(
  caller: Caller,
  linkName: string,
  input: { upTo?: unknown },
): Promise<void> {
  const workspace = await requireMember(caller, linkName);
  const upTo = checkedNumber(input.upTo);
  await markAsRead(caller, workspace, lte(notification.id, upTo));
}

async function markAsRead(
  caller: Caller,
  workspace: Workspace,
  which: ReturnType<typeof eq>,
) {
  await getDatabase()
    .update(notification)
    .set({ readAt: new Date() })
    .where(and(inboxOf(caller, workspace), isNull(notification.readAt), which));
}

function checkedNumber(input: unknown): number {
  const id = Number(input);
  if (Number.isSafeInteger(id) && id > 0) return id;
  throw new Refusal("not found", "Notification not found.");
}
