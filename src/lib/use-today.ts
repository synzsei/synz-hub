import { useSyncExternalStore } from "react";

import { dayAt } from "@/lib/days";

// Checked every minute, so a page left open overnight moves on to the new day.
function everyMinute(check: () => void) {
  const timer = setInterval(check, 60_000);
  return () => clearInterval(timer);
}

/**
 * Today where the viewer is. Null while the server prepares the page, because
 * it doesn't know their timezone.
 */
export const useToday = (): string | null =>
  useSyncExternalStore(
    everyMinute,
    () => dayAt(new Date()),
    () => null,
  );
