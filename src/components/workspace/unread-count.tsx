"use client";

import { apiPaths } from "@/lib/api-paths";
import { useLive } from "@/lib/use-live";

/** How many of the viewer's Notifications are unread, if any. */
export function UnreadCount({ linkName }: { linkName: string }) {
  const unread = useLive<number>(apiPaths.unread(linkName));

  if (unread === 0) return null;
  return (
    <span className="ml-auto rounded-full bg-primary px-1.5 text-xs font-semibold text-primary-foreground">
      {unread > 99 ? "99+" : unread}
      <span className="sr-only"> unread</span>
    </span>
  );
}
