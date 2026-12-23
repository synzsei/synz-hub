"use client";

import Link from "next/link";

import { Message } from "@/components/form";
import { Moment } from "@/components/moment";
import { Button } from "@/components/ui/button";
import { apiPaths } from "@/lib/api-paths";
import type { NotificationReason } from "@/lib/notification-rules";
import { DELETED_USER } from "@/lib/task-rules";
import { useInbox } from "@/lib/use-inbox";
import { useLive } from "@/lib/use-live";
import type { Notification } from "@/server/data/notifications";

/** What someone did, to read between their name and the Task. */
const did: Record<NotificationReason, string> = {
  assigned: "assigned you",
  commented: "commented on",
  mentioned: "mentioned you in",
};

/** The viewer's Notifications in a Workspace. */
export function Inbox({ linkName }: { linkName: string }) {
  const notifications = useLive<Notification[]>(
    apiPaths.notifications(linkName),
  );
  const { markRead, markAllRead, outcome } = useInbox(linkName);

  return (
    <>
      <div className="flex items-center gap-3">
        <h1 className="flex-1 text-2xl font-semibold tracking-tight">Inbox</h1>
        {notifications.some(({ isRead }) => !isRead) && (
          <Button
            variant="outline"
            size="sm"
            onClick={() => markAllRead(notifications[0].id)}
          >
            Mark all as read
          </Button>
        )}
      </div>
      {outcome && <Message {...outcome} />}
      {notifications.length === 0 && (
        <p className="text-muted-foreground">
          Nothing yet. You&apos;ll hear when someone assigns you a Task,
          comments on one of yours, or mentions you.
        </p>
      )}
      <ul aria-label="Notifications" className="flex flex-col divide-y">
        {notifications.map((notification) => {
          const { id, by, reason, task, commentId, at, isRead } = notification;
          const read = () => markRead(notification);
          return (
            <li key={id} className="flex items-start gap-3 py-3">
              <Link
                href={`/${linkName}/${task.key}${commentId ? `#comment-${commentId}` : ""}`}
                className="group flex min-w-0 flex-1 flex-col gap-1"
                onClick={read}
                // A middle click opens it in another tab.
                onAuxClick={read}
              >
                <span
                  className={isRead ? "break-words" : "font-medium break-words"}
                >
                  {!isRead && <span className="sr-only">Unread: </span>}
                  {by?.name ?? DELETED_USER} {did[reason]} {task.key}{" "}
                  <span className="group-hover:underline">{task.title}</span>
                </span>
                <span className="text-sm">
                  <Moment at={at} />
                </span>
              </Link>
              {!isRead && (
                <Button variant="outline" size="sm" onClick={read}>
                  Mark as read
                  <span className="sr-only">: {task.title}</span>
                </Button>
              )}
            </li>
          );
        })}
      </ul>
    </>
  );
}
