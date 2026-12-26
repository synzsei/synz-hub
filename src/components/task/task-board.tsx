"use client";

import {
  DndContext,
  DragOverlay,
  type DragMoveEvent,
  MouseSensor,
  pointerWithin,
  TouchSensor,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
} from "@dnd-kit/core";
import Link from "next/link";
import {
  memo,
  type KeyboardEvent,
  useCallback,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import { Message } from "@/components/form";
import { InPlace } from "@/components/in-place";
import { StatusHeading } from "@/components/project/status-heading";
import { useIsReadOnly } from "@/components/read-only";
import type { ShownTasks } from "@/components/task/project-tasks";
import { MoveToMenu } from "@/components/task/move-to-menu";
import { TaskDetails } from "@/components/task/task-details";
import { useMoveTask } from "@/components/task/use-move-task";
import { panel } from "@/components/ui/card";
import { atBottom, moveTo, type Place, placeAt } from "@/lib/board";
import { motionTime } from "@/lib/motion";
import { sortTasks, type TaskSort, taskSorts } from "@/lib/task-filters";
import { cn } from "@/lib/utils";
import type { Status } from "@/server/data/projects";
import type { TaskSummary } from "@/server/data/tasks";

/** The Task being moved, where it would go now, and how it's being moved. */
type Held = { key: string; place: Place; by: "pointer" | "keyboard" };

const samePlace = (a: Place, b: Place) =>
  a.statusId === b.statusId && a.above === b.above && a.below === b.below;

/** A Project's Tasks as a board, with a column for each Status. */
export function TaskBoard({
  linkName,
  prefix,
  statuses,
  allStatuses,
  tasks,
  sort,
}: ShownTasks) {
  const { move, outcome } = useMoveTask(linkName, prefix);
  const [held, setHeld] = useState<Held>();
  const [landing, setLanding] = useState({ duration: 0, easing: "linear" });
  const [announcement, setAnnouncement] = useState("");
  const board = useRef<HTMLDivElement>(null);
  /** What has focus on a card that's moving to another column. */
  const refocus = useRef<{ key: string; statusId: string; control: string }>(
    undefined,
  );
  const helpId = useId();
  const isReadOnly = useIsReadOnly();

  // While a Task is held, it's shown where it would go.
  const shown = useMemo(
    () => sortTasks(held ? moveTo(tasks, held.key, held.place) : tasks, sort),
    [tasks, held, sort],
  );
  const columns = Map.groupBy(shown, ({ statusId }) => statusId);

  // A card in another column is a new element, so give it back its focus.
  useLayoutEffect(() => {
    if (!refocus.current) return;
    const { key, statusId, control } = refocus.current;
    const moved = board.current?.querySelector<HTMLElement>(
      `[data-status="${statusId}"] [data-task="${key}"] ${control}`,
    );
    if (!moved) return;
    refocus.current = undefined;
    moved.focus();
  });

  /** Says where a Task is, for people who can't see it move. */
  const say = (verb: string, key: string, place: Place) => {
    const { name } = statuses.find(({ id }) => id === place.statusId)!;
    const inStatus = sortTasks(moveTo(tasks, key, place), sort).filter(
      ({ statusId }) => statusId === place.statusId,
    );
    const at = inStatus.findIndex((task) => task.key === key) + 1;
    setAnnouncement(`${verb} ${key}: ${name}, ${at} of ${inStatus.length}.`);
  };

  /**
   * A place in a column. While the board is sorted, the sort decides where a
   * Task shows, so only the Status can change.
   */
  const placeIn = (key: string, statusId: string, position: number) =>
    sort ? atBottom(statusId) : placeAt(tasks, key, statusId, position);

  function startPlace(key: string): Place {
    const { statusId } = tasks.find((task) => task.key === key)!;
    const inStatus = tasks.filter((task) => task.statusId === statusId);
    const at = inStatus.findIndex((task) => task.key === key);
    return placeIn(key, statusId, at);
  }

  const keepFocus = (key: string, { statusId }: Place) => {
    refocus.current = { key, statusId, control: "a" };
  };

  function pickUp(key: string, by: Held["by"]) {
    const place = startPlace(key);
    setHeld({ key, place, by });
    setLanding({ ...landing, duration: motionTime() });
    say("Picked up", key, place);
  }

  function hold(place: Place) {
    if (!held || samePlace(held.place, place)) return;
    setHeld({ ...held, place });
    if (held.by !== "keyboard") return;
    say("Moved", held.key, place);
    keepFocus(held.key, place);
  }

  /** Someone else may have moved or deleted what's held, or where it's going. */
  function isLost({ key, place }: Held) {
    return (
      !tasks.some((task) => task.key === key) ||
      !statuses.some(({ id }) => id === place.statusId)
    );
  }

  function drop() {
    if (!held) return;
    if (isLost(held)) return setHeld(undefined);
    const { key, place } = held;
    const start = startPlace(key);
    if (!samePlace(place, start)) move(key, place, start.statusId);
    say("Dropped", key, place);
    // A moment later, once the board shows the change by itself.
    setTimeout(() => setHeld(undefined));
  }

  function cancel() {
    if (!held) return;
    if (isLost(held)) return setHeld(undefined);
    const place = startPlace(held.key);
    setHeld(undefined);
    say("Put back", held.key, place);
    if (held.by === "keyboard") keepFocus(held.key, place);
  }

  function dragMove({ active, over, delta, activatorEvent }: DragMoveEvent) {
    if (!over) return;
    const start =
      "touches" in activatorEvent
        ? (activatorEvent as TouchEvent).touches[0]
        : (activatorEvent as MouseEvent);
    const statusId = String(over.id);
    const cards = [
      ...board.current!.querySelectorAll<HTMLElement>(
        `[data-status="${statusId}"] [data-task]`,
      ),
    ].filter((card) => card.dataset.task !== active.id);
    const y = start.clientY + delta.y;
    hold(placeIn(String(active.id), statusId, countAbove(cards, y)));
  }

  function keyDown(event: KeyboardEvent, key: string) {
    if (!held) {
      if (event.key !== " ") return;
      event.preventDefault();
      pickUp(key, "keyboard");
      return;
    }
    if (held.by !== "keyboard") return;
    if (event.key === "Tab" || isLost(held)) return cancel();
    const { statusId } = held.place;
    const column = statuses.findIndex(({ id }) => id === statusId);
    const others = shown.filter((task) => task.statusId === statusId);
    const at = others.findIndex((task) => task.key === held.key);
    const beside = (step: number) => {
      const next = statuses[column + step];
      if (next) hold(placeIn(held.key, next.id, at));
    };
    const along = (step: number) => {
      if (sort) setAnnouncement(sortedHint(sort));
      else hold(placeIn(held.key, statusId, at + step));
    };
    const actions: Record<string, () => void> = {
      ArrowUp: () => along(-1),
      ArrowDown: () => along(1),
      ArrowLeft: () => beside(-1),
      ArrowRight: () => beside(1),
      " ": drop,
      Enter: drop,
      Escape: cancel,
    };
    if (!actions[event.key]) return;
    event.preventDefault();
    actions[event.key]();
  }

  // The latest version, behind a function that never changes, so that moving
  // one Task doesn't draw all the others again.
  const latest = useRef({ keyDown, move });
  useLayoutEffect(() => {
    latest.current = { keyDown, move };
  });
  const onKeyDown = useCallback(
    (event: KeyboardEvent, key: string) => latest.current.keyDown(event, key),
    [],
  );
  const onMove = useCallback((key: string, statusId: string) => {
    latest.current.move(key, atBottom(statusId));
    refocus.current = { key, statusId, control: "select" };
  }, []);

  const sensors = useSensors(
    // A click that barely moves still opens the Task.
    useSensor(MouseSensor, { activationConstraint: { distance: 5 } }),
    // A swipe still scrolls. Holding a Task for a moment picks it up.
    useSensor(TouchSensor, {
      activationConstraint: { delay: 200, tolerance: 8 },
    }),
  );
  const dragged =
    held?.by === "pointer" && tasks.find(({ key }) => key === held.key);

  return (
    <>
      <InPlace>{outcome && <Message {...outcome} />}</InPlace>
      {sort && !isReadOnly && (
        <p className="text-sm text-muted-foreground">{sortedHint(sort)}</p>
      )}
      <p id={helpId} hidden>
        Press Space to pick up this Task, the arrow keys to move it, Space to
        drop it, and Escape to put it back.
      </p>
      <p role="status" aria-label="Moves on the board" className="sr-only">
        {announcement}
      </p>
      <DndContext
        id={helpId}
        sensors={sensors}
        collisionDetection={pointerWithin}
        onDragStart={({ active }) => pickUp(String(active.id), "pointer")}
        onDragMove={dragMove}
        onDragEnd={() => {
          ignoreNextClick();
          drop();
        }}
        onDragCancel={() => {
          ignoreNextClick();
          cancel();
        }}
        accessibility={{ announcements: SILENT }}
      >
        <div
          ref={board}
          role="group"
          aria-label="Board"
          // So that the arrow keys can scroll it, also without any Tasks.
          tabIndex={0}
          className="-mx-(--gutter) -mb-6 flex grow gap-2 overflow-x-auto px-(--gutter) pb-4 focus-visible:-outline-offset-2"
        >
          {statuses.map((status) => (
            <Column
              key={status.id}
              status={status}
              statuses={allStatuses}
              tasks={columns.get(status.id) ?? NONE}
              held={held?.place.statusId === status.id ? held : undefined}
              linkName={linkName}
              helpId={helpId}
              onKeyDown={onKeyDown}
              onMove={onMove}
            />
          ))}
        </div>
        <DragOverlay dropAnimation={landing}>
          {dragged && (
            <div className="cursor-grabbing rounded-lg border border-primary bg-muted px-3 py-2 shadow-float">
              <p className="font-medium">{dragged.title}</p>
              <p className="text-sm text-muted-foreground">{dragged.key}</p>
            </div>
          )}
        </DragOverlay>
      </DndContext>
    </>
  );
}

const sortedHint = (sort: TaskSort) =>
  `Sorted by ${taskSorts[sort]}. You can move Tasks between columns. To reorder them in one, sort by Board Order.`;

/**
 * Letting go of a dragged card also counts as a click on its link, which would
 * open the Task.
 */
function ignoreNextClick() {
  const ignore = (event: MouseEvent) => {
    event.preventDefault();
    event.stopPropagation();
  };
  window.addEventListener("click", ignore, { capture: true, once: true });
  // The click comes at once, or not at all.
  setTimeout(() => window.removeEventListener("click", ignore, true), 50);
}

/** The board says these itself, the same way for every way of moving. */
const SILENT = {
  onDragStart: () => undefined,
  onDragOver: () => undefined,
  onDragEnd: () => undefined,
  onDragCancel: () => undefined,
};

const NONE: TaskSummary[] = [];

/** How many cards have their middle above a height on the screen. */
function countAbove(cards: HTMLElement[], y: number): number {
  let [low, high] = [0, cards.length];
  while (low < high) {
    const middle = (low + high) >> 1;
    const { top, height } = cards[middle].getBoundingClientRect();
    if (top + height / 2 < y) low = middle + 1;
    else high = middle;
  }
  return low;
}

type CardProps = {
  statuses: Status[];
  linkName: string;
  helpId: string;
  onKeyDown: (event: KeyboardEvent, key: string) => void;
  onMove: (key: string, statusId: string) => void;
};

type ColumnProps = CardProps & {
  status: Status;
  tasks: TaskSummary[];
  held?: Held;
};

const Column = memo(function Column({
  status,
  tasks,
  held,
  ...card
}: ColumnProps) {
  const { setNodeRef } = useDroppable({ id: status.id });
  const id = useId();

  return (
    <section
      ref={setNodeRef}
      aria-labelledby={id}
      data-status={status.id}
      className={cn(
        panel,
        "flex min-h-60 min-w-49 flex-1 flex-col max-md:min-w-[78%]",
      )}
    >
      <StatusHeading id={id} status={status} count={tasks.length} />
      <ul>
        {tasks.map((task) => (
          <Card
            key={task.key}
            task={task}
            status={status}
            heldBy={task.key === held?.key ? held.by : undefined}
            {...card}
          />
        ))}
      </ul>
      {tasks.length === 0 && (
        <p className="px-2 pb-2 text-sm text-muted-foreground">No Tasks</p>
      )}
    </section>
  );
}, isSameColumn);

/** A column with the same Tasks isn't drawn again while others change. */
function isSameColumn(before: ColumnProps, after: ColumnProps) {
  return (Object.keys(after) as (keyof ColumnProps)[]).every(
    (name) =>
      after[name] === before[name] ||
      (name === "tasks" &&
        after.tasks.length === before.tasks.length &&
        after.tasks.every((task, i) => task === before.tasks[i])),
  );
}

type CardContentProps = CardProps & { task: TaskSummary; status: Status };

const Card = memo(function Card({
  heldBy,
  ...content
}: CardContentProps & { heldBy?: Held["by"] }) {
  const { task } = content;
  const isReadOnly = useIsReadOnly();
  const { setNodeRef, listeners } = useDraggable({
    id: task.key,
    disabled: isReadOnly,
  });

  return (
    <li
      ref={setNodeRef}
      data-task={task.key}
      {...listeners}
      className={cn(
        !isReadOnly && "cursor-grab",
        "group touch-manipulation rounded-lg bg-muted py-1.5 pr-1.5 pl-2.5 select-none [contain-intrinsic-size:auto_3.5rem] [content-visibility:auto] not-last:mb-1 hover:bg-accent",
        // With a pointer, the Task itself is under it, so a line is enough.
        heldBy === "pointer" &&
          "h-[3px] overflow-hidden bg-primary p-0 *:opacity-0 hover:bg-primary",
        heldBy === "keyboard" &&
          "bg-accent outline-2 -outline-offset-2 outline-primary",
      )}
    >
      <CardContent {...content} />
    </li>
  );
});

/** Apart from its card, because all cards are drawn again when a drag starts. */
const CardContent = memo(function CardContent({
  task,
  status,
  statuses,
  linkName,
  helpId,
  onKeyDown,
  onMove,
}: CardContentProps) {
  const isReadOnly = useIsReadOnly();

  return (
    <>
      <div className="flex items-start gap-1">
        <Link
          href={`/${linkName}/${task.key}`}
          draggable={false}
          prefetch={false}
          aria-describedby={isReadOnly ? undefined : helpId}
          onKeyDown={(event) => {
            if (!isReadOnly) onKeyDown(event, task.key);
          }}
          className="min-w-0 flex-1 font-medium hover:underline"
        >
          {task.title}
        </Link>
        {!isReadOnly && (
          <MoveToMenu
            taskKey={task.key}
            statusId={status.id}
            statuses={statuses}
            onMove={onMove}
          />
        )}
      </div>
      <div className="flex items-center gap-1.5 text-sm text-muted-foreground">
        <span className="shrink-0">{task.key}</span>
        <TaskDetails
          task={task}
          category={status.category}
          isOnBoard
          className="grow gap-x-1.5"
        />
      </div>
    </>
  );
});
