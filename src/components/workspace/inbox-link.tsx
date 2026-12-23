"use client";

import Link from "next/link";

import { apiPaths } from "@/lib/api-paths";
import { useLive } from "@/lib/use-live";

/** Leads to the Inbox, and says how many Notifications are unread. */
export function InboxLink({ linkName }: { linkName: string }) {
  const unread = useLive<number>(apiPaths.unread(linkName));

  return (
    <Link href={`/${linkName}/inbox`}>
      <span className="underline">Inbox</span>
      {unread > 0 && (
        <span className="ml-1 rounded-full bg-primary px-1.5 py-0.5 text-xs font-medium text-primary-foreground">
          {unread > 99 ? "99+" : unread}
          <span className="sr-only"> unread</span>
        </span>
      )}
    </Link>
  );
}
