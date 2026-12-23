"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

/** The link name of the Workspace this tab last showed. */
let lastOpen: string | undefined;

export function RememberWorkspace({ linkName }: { linkName: string }) {
  useEffect(() => {
    lastOpen = linkName;
  }, [linkName]);
  return null;
}

/**
 * Sends a Member home if the Workspace they had open was deleted, or they were
 * removed from it. Anyone else only sees "Page not found", because telling them
 * apart would reveal which Workspaces exist.
 */
export function LeaveGoneWorkspace() {
  const router = useRouter();

  useEffect(() => {
    const linkName = window.location.pathname.split("/")[1];
    if (!lastOpen || lastOpen !== linkName) return;
    // The page may be missing for another reason, such as a mistyped address.
    fetch(`/api/workspaces/${linkName}`).then(
      ({ status }) => {
        if (status !== 404) return;
        lastOpen = undefined;
        router.replace("/");
        router.refresh();
      },
      () => {},
    );
  }, [router]);

  return null;
}
