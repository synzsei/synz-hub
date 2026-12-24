import { apiPaths } from "@/lib/api-paths";
import { moveTo, type Place } from "@/lib/board";
import { useInstantChange } from "@/lib/use-change";
import type { TaskList } from "@/server/data/tasks";

/** Moves Tasks around a Project's board or list, shown right away. */
export function useMoveTask(linkName: string, prefix: string) {
  const { change, outcome } = useInstantChange();

  /**
   * `from` is the Status it's under now. Within one, only the order is sent:
   * someone else may have changed the Status meanwhile, which must survive.
   */
  function move(key: string, place: Place, from?: string) {
    const { statusId, ...order } = place;
    void change({
      method: "PATCH",
      path: apiPaths.task(linkName, key),
      fields: statusId === from ? order : place,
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
