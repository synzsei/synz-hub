import { useSuspenseQuery } from "@tanstack/react-query";

import { useUnsaved } from "@/lib/use-change";

async function read(path: string) {
  const response = await fetch(path);
  if (!response.ok) throw new Error(`Reading ${path}: ${response.status}`);
  return response.json();
}

/**
 * The newest data for an address of the API. The page passes its first version
 * to <LiveData>, so there's nothing to wait for. Every change made with
 * a hook from use-change.ts loads it again, and is part of it until then.
 */
export function useLive<T>(path: string): T {
  const { data } = useSuspenseQuery<T>({
    queryKey: [path],
    queryFn: () => read(path),
  });
  return useUnsaved(path, data);
}
