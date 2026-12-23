import { useQuery, useQueryClient } from "@tanstack/react-query";

import { apiPaths } from "@/lib/api-paths";
import { read } from "@/lib/use-live";
import type { Member } from "@/server/data/members";

const NONE: Member[] = [];

/** The Workspace's Members. Empty until they're loaded, a moment later. */
export function useMembers(linkName: string): Member[] {
  const path = apiPaths.members(linkName);
  const { data } = useQuery<Member[]>({
    queryKey: [path],
    queryFn: () => read(path),
  });
  return data ?? NONE;
}

/** Reads the Members that this page loaded before, without loading them. */
export function useKnownMembers(linkName: string): () => Member[] {
  const client = useQueryClient();
  return () =>
    client.getQueryData<Member[]>([apiPaths.members(linkName)]) ?? NONE;
}
