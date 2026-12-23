"use client";

import {
  useIsMutating,
  useQueryClient,
  type Query,
} from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useSyncExternalStore } from "react";

import { Message } from "@/components/form";
import { ReadFailed } from "@/lib/use-live";

/** Why reading something on the page failed, until it works again. */
function failure(queries: Query[]) {
  const reasons = queries
    .filter((query) => query.isActive())
    .map(({ state }) => state.error)
    .filter((reason) => reason !== null);
  const status = (reason: Error) =>
    reason instanceof ReadFailed ? reason.status : undefined;
  // Signed out, or what the page shows is gone.
  if (reasons.some((reason) => [401, 404].includes(status(reason) ?? 0))) {
    return "gone";
  }
  // A lower Role reads less. The page adapts once it knows the new Role.
  if (reasons.some((reason) => status(reason) !== 403)) return "unreachable";
}

/** Says so while the page can't get new data, and leaves pages that are gone. */
export function LiveStatus() {
  const cache = useQueryClient().getQueryCache();
  const router = useRouter();
  const problem = useSyncExternalStore(
    useCallback((onChange) => cache.subscribe(onChange), [cache]),
    () => failure(cache.getAll()),
    () => undefined,
  );
  const isSaving = useIsMutating() > 0;

  useEffect(() => {
    // The server knows where to go: to sign in, or to "Page not found".
    if (problem === "gone") router.refresh();
  }, [problem, router]);

  useEffect(() => {
    if (!isSaving) return;
    // Lets the browser ask first, so that no change is lost.
    const ask = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", ask);
    return () => window.removeEventListener("beforeunload", ask);
  }, [isSaving]);

  if (problem !== "unreachable") return null;
  return (
    <div className="fixed inset-x-4 bottom-4 z-50 mx-auto max-w-md rounded-md shadow-float">
      <Message>
        Can&apos;t reach Synz Hub. This page may be out of date. It catches up
        by itself once the connection is back.
      </Message>
    </div>
  );
}
