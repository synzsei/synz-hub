"use client";

import { Count } from "@/components/count";
import { apiPaths } from "@/lib/api-paths";
import { useLive } from "@/lib/use-live";

/** How many of the viewer's Notifications are unread, if any. */
export function UnreadCount({ linkName }: { linkName: string }) {
  const unread = useLive<number>(apiPaths.unread(linkName));

  return <Count count={unread} of="unread" className="ml-auto" />;
}
