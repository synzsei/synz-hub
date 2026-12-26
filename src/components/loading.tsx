"use client";

import { useEffect, useSyncExternalStore } from "react";

/** How many shapes of pages are shown. There can be new ones before the last leave. */
let shown = 0;
const listeners = new Set<() => void>();
function show(change: 1 | -1) {
  shown += change;
  for (const listener of listeners) listener();
}
function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

/**
 * Tells screen readers once that a page is loading, however many shapes take
 * turns until it's there. It has to be on the page before that, because not all
 * of them notice something that's new altogether.
 */
export function LoadingStatus() {
  const isLoading = useSyncExternalStore(
    subscribe,
    () => shown > 0,
    () => false,
  );
  return (
    <p aria-live="polite" data-slot="loading-status" className="sr-only">
      {isLoading && "Loading…"}
    </p>
  );
}

/** Has `LoadingStatus` say it for as long as this is shown. */
export function AnnounceLoading() {
  useEffect(() => {
    show(1);
    return () => show(-1);
  }, []);
  // For whoever reads the page before this has run.
  return <p className="sr-only">Loading…</p>;
}

/** In place of a page without shapes of its own, such as those to sign in. */
export function Loading() {
  return (
    <p role="status" className="py-3 text-muted-foreground">
      Loading…
    </p>
  );
}
