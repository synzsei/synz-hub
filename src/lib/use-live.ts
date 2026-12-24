import { useSuspenseQuery } from "@tanstack/react-query";

async function read(path: string) {
  const response = await fetch(path);
  if (!response.ok) throw new Error(`Reading ${path}: ${response.status}`);
  return response.json();
}

/**
 * The newest data for an address of the API. The page passes its first version
 * to <LiveData>, so there's nothing to wait for. Every change made with
 * `useChange` or `useAction` loads it again.
 */
export function useLive<T>(path: string): T {
  return useSuspenseQuery<T>({ queryKey: [path], queryFn: () => read(path) })
    .data;
}
