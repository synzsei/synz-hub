"use client";

import Link from "next/link";
import { useRef, useState } from "react";

import { Message } from "@/components/form";
import { GlideToPlace } from "@/components/glide-to-place";
import { PageHeading } from "@/components/headings";
import { InPlace } from "@/components/in-place";
import { Moment } from "@/components/moment";
import { NoRows, Row, Rows } from "@/components/rows";
import { Button } from "@/components/ui/button";
import { apiPaths } from "@/lib/api-paths";
import type { NotificationReason } from "@/lib/notification-rules";
import { DELETED_USER } from "@/lib/task-rules";
import { useInbox } from "@/lib/use-inbox";
import { useLive } from "@/lib/use-live";
import { cn } from "@/lib/utils";
import type { Notification } from "@/server/data/notifications";

/** What someone did, to read between their name and the Task. */
const did: Record<NotificationReason, string> = {
  assigned: "assigned you",
  commented: "commented on",
  mentioned: "mentioned you in",
};

/**
 * When all are marked as read, each clears a little after the one above it. The
 * ninth and all below it go together, so that it's over in under two times the
 * usual time, however many there are.
 */
const delayOf = (place: number) =>
  place > 0 ? `calc(var(--motion) * ${Math.min(place, 8) / 10})` : undefined;

/** The viewer's Notifications in a Workspace. */
export function Inbox({ linkName }: { linkName: string }) {
  const notifications = useLive<Notification[]>(
    apiPaths.notifications(linkName),
  );
  const { markRead, markAllRead, outcome } = useInbox(linkName);
  const list = useRef<HTMLUListElement>(null);
  /** Those that were last marked as read together, in order. */
  const [together, setTogether] = useState<number[]>([]);

  function readAll() {
    const unread = notifications.filter(({ isRead }) => !isRead);
    setTogether(unread.map(({ id }) => id));
    markAllRead(notifications[0].id);
  }

  return (
    <>
      <PageHeading
        actions={
          notifications.some(({ isRead }) => !isRead) && (
            <Button variant="outline" size="sm" onClick={readAll}>
              Mark all as read
            </Button>
          )
        }
      >
        Inbox
      </PageHeading>
      <InPlace>{outcome && <Message {...outcome} />}</InPlace>
      {notifications.length === 0 && (
        <NoRows>
          Nothing yet. You&apos;ll hear when someone assigns you a Task,
          comments on one of yours, or mentions you.
        </NoRows>
      )}
      <Rows ref={list} aria-label="Notifications">
        {notifications.map((notification) => {
          const { id, by, reason, task, commentId, at, isRead } = notification;
          const read = () => {
            setTogether([]);
            markRead(notification);
          };
          const transitionDelay = isRead
            ? delayOf(together.indexOf(id))
            : undefined;
          return (
            <Row key={id} data-glides={id} className="flex items-center gap-3">
              <Link
                href={`/${linkName}/${task.key}${commentId ? `#comment-${commentId}` : ""}`}
                className="group flex min-w-0 flex-1 flex-col"
                onClick={read}
                // A middle click opens it in another tab.
                onAuxClick={read}
              >
                <span
                  className={cn(
                    "transition-[color,font-weight]",
                    isRead ? "text-muted-foreground" : "font-medium",
                  )}
                  style={{ transitionDelay }}
                >
                  {!isRead && <span className="sr-only">Unread: </span>}
                  {by?.name ?? DELETED_USER} {did[reason]} {task.key}{" "}
                  <span className="group-hover:underline">{task.title}</span>
                </span>
                <span className="text-sm">
                  <Moment at={at} />
                </span>
              </Link>
              <Button
                variant="outline"
                size="sm"
                onClick={read}
                // It fades before it's hidden, but can't be pressed any more.
                hidden={isRead}
                inert={isRead}
                className="transition-[color,background-color,opacity,display] transition-discrete [&[hidden]]:opacity-0"
                style={{ transitionDelay }}
              >
                Mark as read
                <span className="sr-only">: {task.title}</span>
              </Button>
            </Row>
          );
        })}
      </Rows>
      <GlideToPlace holder={list} />
    </>
  );
}
