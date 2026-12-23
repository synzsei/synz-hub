import { apiPaths } from "@/lib/api-paths";
import { moveTo, placeAt } from "@/lib/board";
import type { Edit } from "@/lib/use-change";
import type { Task, TaskList } from "@/server/data/tasks";

type Editable =
  | "title"
  | "description"
  | "mentions"
  | "status"
  | "assignee"
  | "priority"
  | "dueDate";

/** Shows changed fields of a Task on its own page and in its Project. */
export function taskEdits(
  linkName: string,
  { key, project }: Task,
  { status, ...changes }: Partial<Pick<Task, Editable>>,
): Edit[] {
  return [
    {
      path: apiPaths.task(linkName, key),
      apply: (task: Task) => ({
        ...task,
        ...changes,
        ...(status && { status }),
      }),
    },
    {
      path: apiPaths.tasks(linkName, project.prefix),
      apply: (list: TaskList) => {
        // Another Status puts it at the bottom there.
        const tasks = status
          ? moveTo(
              list.tasks,
              key,
              placeAt(list.tasks, key, status.id, Infinity),
            )
          : list.tasks;
        return {
          ...list,
          tasks: tasks.map((task) =>
            task.key === key ? { ...task, ...changes } : task,
          ),
        };
      },
    },
  ];
}
