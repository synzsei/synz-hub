import { apiPaths } from "@/lib/api-paths";
import { type Edit, useInstantChange } from "@/lib/use-change";
import type { Notification } from "@/server/data/notifications";

/** Marks the viewer's Notifications as read. */
export function useInbox(linkName: string) {
  const { change, outcome } = useInstantChange();
  const path = apiPaths.notifications(linkName);
  const readUpTo = (isRead: (id: number) => boolean, count: number): Edit[] => [
    {
      path,
      apply: (notifications: Notification[]) =>
        notifications.map((notification) =>
          isRead(notification.id)
            ? { ...notification, isRead: true }
            : notification,
        ),
    },
    {
      path: apiPaths.unread(linkName),
      apply: (unread: number) => Math.max(0, unread - count),
    },
  ];

  function markRead({ id, isRead }: Notification) {
    if (isRead) return;
    void change({
      method: "PATCH",
      path: `${path}/${id}`,
      edits: readUpTo((other) => other === id, 1),
    });
  }

  /** Leaves alone what arrived since the page last looked. */
  function markAllRead(upTo: number) {
    void change({
      method: "PATCH",
      path,
      fields: { upTo },
      edits: readUpTo((id) => id <= upTo, Infinity),
    });
  }

  return { markRead, markAllRead, outcome };
}
