"use client";

import { Menu } from "@base-ui/react/menu";
import { EllipsisIcon } from "lucide-react";
import { createContext, memo, useContext, useId, useState } from "react";

import { StatusMark } from "@/components/project/status-mark";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import type { Status } from "@/server/data/projects";

type Opened = { taskKey: string; statusId: string };

const createMenu = () => Menu.createHandle<Opened>();
const MenuContext = createContext<{
  id: string;
  menu: ReturnType<typeof createMenu>;
} | null>(null);

/**
 * Lets each `MoveToButton` in it change its Task's Status without dragging.
 * They share one menu, because a board has hundreds of them.
 */
export function MoveToMenu({
  statuses,
  onMove,
  children,
}: {
  statuses: Status[];
  onMove: (taskKey: string, statusId: string) => void;
  children: React.ReactNode;
}) {
  const id = useId();
  const [shared] = useState(() => ({ id, menu: createMenu() }));

  return (
    <MenuContext value={shared}>
      {children}
      <DropdownMenu handle={shared.menu}>
        {({ payload: opened }) => (
          <DropdownMenuContent align="end">
            <DropdownMenuRadioGroup
              value={opened?.statusId}
              onValueChange={(statusId: string) => {
                if (opened && statusId !== opened.statusId) {
                  onMove(opened.taskKey, statusId);
                }
              }}
            >
              {statuses.map(({ id, name, category }) => (
                <DropdownMenuRadioItem key={id} value={id} closeOnClick>
                  <StatusMark category={category} />
                  <span className="max-w-60 truncate">{name}</span>
                </DropdownMenuRadioItem>
              ))}
            </DropdownMenuRadioGroup>
          </DropdownMenuContent>
        )}
      </DropdownMenu>
    </MenuContext>
  );
}

/** Opens the menu for one Task. */
export const MoveToButton = memo(function MoveToButton({
  taskKey,
  statusId,
}: Opened) {
  const { id, menu } = useContext(MenuContext)!;

  return (
    <DropdownMenuTrigger
      handle={menu}
      // The same in every column, so the focus finds a Task that has moved.
      id={`${id}-${taskKey}`}
      payload={{ taskKey, statusId }}
      aria-label={`Move ${taskKey} to`}
      // Pressing it doesn't pick up the card that it's on.
      onMouseDown={(event) => event.stopPropagation()}
      onTouchStart={(event) => event.stopPropagation()}
      className="inline-grid size-6 shrink-0 place-items-center rounded-md hover:bg-accent aria-expanded:bg-accent in-data-task:hover:bg-card in-data-task:aria-expanded:bg-card pointer-coarse:size-9"
    >
      <EllipsisIcon aria-hidden className="size-4 text-muted-foreground" />
    </DropdownMenuTrigger>
  );
});
