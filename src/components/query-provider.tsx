"use client";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useState } from "react";

import { ReadFailed } from "@/lib/use-live";

const REFRESH_EVERY = 10_000;

export const newQueryClient = () =>
  new QueryClient({
    defaultOptions: {
      queries: {
        // Only while the page is visible, and right away when it is again.
        refetchInterval: REFRESH_EVERY,
        refetchOnReconnect: "always",
        // The server just read what a page starts with.
        staleTime: 5_000,
        // Without a connection, fail and say so instead of waiting for one.
        networkMode: "always",
        // Asking again doesn't change a refusal.
        retry: (count, error) =>
          count < 2 && !(error instanceof ReadFailed && error.status < 500),
        retryDelay: 1_000,
      },
    },
  });

/** Gives the app's screens TanStack Query, for talking to the Route Handlers. */
export function QueryProvider({ children }: { children: React.ReactNode }) {
  const [client] = useState(newQueryClient);
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}
