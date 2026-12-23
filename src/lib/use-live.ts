import { useSuspenseQuery } from "@tanstack/react-query";

import { useUnsaved } from "@/lib/use-change";

/** The server answered, but not with the data. */
export class ReadFailed extends Error {
  constructor(
    path: string,
    readonly status: number,
  ) {
    super(`Reading ${path}: ${status}`);
  }
}

export async function read(path: string) {
  const response = await fetch(path, { signal: AbortSignal.timeout(20_000) });
  if (!response.ok) throw new ReadFailed(path, response.status);
  return response.json();
}

/**
 * The newest data for an address of the API. The page passes its first version
 * to <LiveData>, so there's nothing to wait for. It's loaded again every 10
 * seconds while the page is visible (see <QueryProvider>), and after every
 * change made with a hook from use-change.ts. Until then the change is already
 * part of it.
 */
export function useLive<T>(path: string): T {
  const { data } = useSuspenseQuery<T>({
    queryKey: [path],
    queryFn: () => read(path),
  });
  return useUnsaved(path, data);
}
