import { apiPaths } from "@/lib/api-paths";
import { useLive } from "@/lib/use-live";
import type { MyTasks } from "@/server/data/tasks";

export type MyTask = ReturnType<typeof useMyTasks>["tasks"][number];

/** The newest Tasks assigned to the viewer, each with its Project and Status. */
export function useMyTasks(linkName: string) {
  const { projects, tasks, members } = useLive<MyTasks>(
    apiPaths.myTasks(linkName),
  );
  return {
    projects,
    members,
    tasks: tasks.flatMap((task) => {
      const project = projects.find(({ prefix }) => prefix === task.prefix);
      const status = project?.statuses.find(({ id }) => id === task.statusId);
      return project && status ? [{ ...task, project, status }] : [];
    }),
  };
}
