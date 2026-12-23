import { apiPaths } from "@/lib/api-paths";
import { useLive } from "@/lib/use-live";
import type { ListedProject } from "@/server/data/projects";

/** The newest data of a Project. */
export function useProject(linkName: string, prefix: string): ListedProject {
  const projects = useLive<ListedProject[]>(apiPaths.projects(linkName));
  // The page only opens for a Project that exists.
  return projects.find((project) => project.prefix === prefix)!;
}
