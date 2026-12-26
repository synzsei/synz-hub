"use client";

import Link from "next/link";

import { Message } from "@/components/form";
import { PageHeading } from "@/components/headings";
import { Moment } from "@/components/moment";
import { NoRows, Row, Rows } from "@/components/rows";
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
      <PageHeading
        actions={
          notifications.some(({ isRead }) => !isRead) && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => markAllRead(notifications[0].id)}
            >
              Mark all as read
            </Button>
          )
        }
      >
        Inbox
      </PageHeading>
      {outcome && <Message {...outcome} />}
      {notifications.length === 0 && (
        <NoRows>
          Nothing yet. You&apos;ll hear when someone assigns you a Task,
          comments on one of yours, or mentions you.
        </NoRows>
      )}
      <Rows aria-label="Notifications">
        {notifications.map((notification) => {
          const { id, by, reason, task, commentId, at, isRead } = notification;
          const read = () => markRead(notification);
          return (
            <Row key={id} className="flex items-center gap-3">
              <Link
                href={`/${linkName}/${task.key}${commentId ? `#comment-${commentId}` : ""}`}
                className="group flex min-w-0 flex-1 flex-col"
                onClick={read}
                // A middle click opens it in another tab.
                onAuxClick={read}
              >
                <span
                  className={isRead ? "text-muted-foreground" : "font-medium"}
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
            </Row>
          );
        })}
      </Rows>
    </>
  );
}
