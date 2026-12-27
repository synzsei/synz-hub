import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useCallback, useSyncExternalStore } from "react";

import { useShown } from "@/lib/use-change";

/** The server answered, but not with the data. */
export class ReadFailed extends Error {
  constructor(
    path: string,
    readonly status: number,
  ) {
    super(`Reading ${path}: ${status}`);
  }
}

export async function read(path: string, signal?: AbortSignal) {
  const timeout = AbortSignal.timeout(20_000);
  const response = await fetch(path, {
    signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
  });
  if (!response.ok) throw new ReadFailed(path, response.status);
  return response.json();
}

/**
 * The newest data for an address of the API. The page passes its first version
 * to <LiveData>, so there's nothing to wait for. It's loaded again every 10
 * seconds while the page is visible (see <QueryProvider>), and after every
 * change made with a hook from use-change.ts. Until then the change is already
 * part of it. Others' changes wait while someone types or holds a Task.
 */
export function useLive<T>(path: string): T {
  const { data } = useSuspenseQuery<T>({
    queryKey: [path],
    queryFn: () => read(path),
  });
  return useShown(path, data);
}

/** What the server said last, also while that has to wait. */
export function useNewest<T>(path: string): T | undefined {
  const client = useQueryClient();
  return useSyncExternalStore(
    useCallback(
      (onChange) => client.getQueryCache().subscribe(onChange),
      [client],
    ),
    () => client.getQueryData<T>([path]),
    () => undefined,
  );
}
