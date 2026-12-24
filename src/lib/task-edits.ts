import { apiPaths } from "@/lib/api-paths";
import { atBottom, moveTo } from "@/lib/board";
import type { Edit } from "@/lib/use-change";
import type { MyTasks, Task, TaskList } from "@/server/data/tasks";

type Editable =
  | "title"
  | "description"
  | "mentions"
  | "status"
  | "assignee"
  | "priority"
  | "dueDate";

/** Shows changed fields of a Task on every screen that has it. */
export function taskEdits(
  linkName: string,
  {
    key,
    project,
    openAs = key,
  }: {
    key: string;
    project: { prefix: string };
    /** The key its own page was opened with, if it has another one by now. */
    openAs?: string;
  },
  { status, ...changes }: Partial<Pick<Task, Editable>>,
): Edit[] {
  return [
    {
      path: apiPaths.task(linkName, openAs),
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
          ? moveTo(list.tasks, key, atBottom(status.id))
          : list.tasks;
        return {
          ...list,
          tasks: tasks.map((task) =>
            task.key === key ? { ...task, ...changes } : task,
          ),
        };
      },
    },
    {
      path: apiPaths.myTasks(linkName),
      apply: (list: MyTasks) => ({
        ...list,
        tasks: list.tasks.map((task) =>
          task.key === key
            ? { ...task, ...changes, ...(status && { statusId: status.id }) }
            : task,
        ),
      }),
    },
  ];
}
