import { apiPaths } from "@/lib/api-paths";
import { moveTo, type Place } from "@/lib/board";
import { useInstantChange } from "@/lib/use-change";
import type { TaskList } from "@/server/data/tasks";

/** Moves Tasks around a Project's board or list, shown right away. */
export function useMoveTask(linkName: string, prefix: string) {
  const { change, outcome } = useInstantChange();

  function move(key: string, place: Place) {
    void change({
      method: "PATCH",
      path: apiPaths.task(linkName, key),
      fields: place,
      edits: [
        {
          path: apiPaths.tasks(linkName, prefix),
          apply: (list: TaskList) => ({
            ...list,
            tasks: moveTo(list.tasks, key, place),
          }),
        },
      ],
    });
  }

  return { move, outcome };
}
