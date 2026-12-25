"use client";

import { EllipsisIcon } from "lucide-react";
import { memo } from "react";

type Props = {
  taskKey: string;
  statusId: string;
  statuses: { id: string; name: string }[];
  onMove: (taskKey: string, statusId: string) => void;
};

/**
 * Changes a Task's Status without dragging. It's the browser's own list under
 * an icon, because a board has one for each of its Tasks.
 */
export const MoveToMenu = memo(function MoveToMenu({
  taskKey,
  statusId,
  statuses,
  onMove,
}: Props) {
  return (
    <span className="relative inline-grid size-6 shrink-0 place-items-center rounded-md hover:bg-accent in-data-task:hover:bg-card has-focus-visible:outline-2 has-focus-visible:outline-primary pointer-coarse:size-9">
      <EllipsisIcon aria-hidden className="size-4 text-muted-foreground" />
      <select
        aria-label={`Move ${taskKey} to`}
        value={statusId}
        onChange={(event) => onMove(taskKey, event.target.value)}
        className="absolute inset-0 cursor-pointer appearance-none opacity-0"
      >
        {statuses.map(({ id, name }) => (
          <option key={id} value={id}>
            {name}
          </option>
        ))}
      </select>
    </span>
  );
});
