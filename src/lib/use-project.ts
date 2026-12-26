import { apiPaths } from "@/lib/api-paths";
import { NO_TASKS } from "@/lib/project-rules";
import { useLive } from "@/lib/use-live";
import type { ListedProject } from "@/server/data/projects";

/** Shown for the moment until the server says that the page is gone. */
const GONE: ListedProject = {
  name: "",
  prefix: "",
  description: "",
  color: "gray",
  progress: null,
  taskCounts: NO_TASKS,
  isArchived: false,
};

/** The newest data of a Project. */
export function useProject(linkName: string, prefix: string): ListedProject {
  const projects = useLive<ListedProject[]>(apiPaths.projects(linkName));
  // The page only opens for a Project that exists, but someone may delete it.
  return projects.find((project) => project.prefix === prefix) ?? GONE;
}
