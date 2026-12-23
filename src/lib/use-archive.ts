import { apiPaths } from "@/lib/api-paths";
import { type Edit, useInstantChange } from "@/lib/use-change";
import type { ListedProject } from "@/server/data/projects";
import type { Task } from "@/server/data/tasks";

/** Archives a Project or restores it, shown right away. */
export function useArchive(linkName: string, prefix: string) {
  const { change, outcome } = useInstantChange();

  function setArchived(isArchived: boolean, taskKey?: string) {
    const edits: Edit[] = [
      {
        path: apiPaths.projects(linkName),
        apply: (projects: ListedProject[]) =>
          projects.map((project) =>
            project.prefix === prefix ? { ...project, isArchived } : project,
          ),
      },
    ];
    if (taskKey) {
      edits.push({
        path: apiPaths.task(linkName, taskKey),
        apply: (task: Task) => ({
          ...task,
          project: { ...task.project, isArchived },
        }),
      });
    }
    void change({
      method: "PATCH",
      path: apiPaths.project(linkName, prefix),
      fields: { isArchived },
      edits,
    });
  }

  return { setArchived, outcome };
}
