"use client";

import {
  type CollisionDetection,
  DndContext,
  DragOverlay,
  type DragMoveEvent,
  getClientRect,
  MouseSensor,
  pointerWithin,
  TouchSensor,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
} from "@dnd-kit/core";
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
import { flushSync } from "react-dom";

import { Message } from "@/components/form";
import { countAbove, GlideToPlace } from "@/components/glide-to-place";
import { InPlace } from "@/components/in-place";
import { StatusHeading } from "@/components/project/status-heading";
import { useIsReadOnly } from "@/components/read-only";
import type { ShownTasks } from "@/components/task/project-tasks";
import { TaskLink } from "@/components/task/growing-task";
import { MoveToButton, MoveToMenu } from "@/components/task/move-to-menu";
import { TaskDetails } from "@/components/task/task-details";
import { useMoveTask } from "@/components/task/use-move-task";
import { panel } from "@/components/ui/card";
import { apiPaths } from "@/lib/api-paths";
import { atBottom, moveTo, type Place, placeAt } from "@/lib/board";
import type { StatusCategory } from "@/lib/project-rules";
import { sortTasks, type TaskSort, taskSorts } from "@/lib/task-filters";
import { useNewest } from "@/lib/use-live";
import { useHold } from "@/lib/use-waiting";
import { cn } from "@/lib/utils";
import type { Status } from "@/server/data/projects";
import type { TaskList, TaskSummary } from "@/server/data/tasks";

/**
 * The Task being moved, where it would go now, and how it's being moved. It's
 * dropped until the board shows the change by itself, a moment later.
 */
type Held = {
  key: string;
  place: Place;
  by: "pointer" | "keyboard";
  isDropped?: boolean;
};

/** Someone else may have moved or deleted what's held, or where it's going. */
const isLost = (
  { key, place }: Held,
  { tasks, statuses }: Pick<TaskList, "tasks" | "statuses">,
) =>
  !tasks.some((task) => task.key === key) ||
  !statuses.some(({ id }) => id === place.statusId);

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
  holder: board,
}: ShownTasks) {
  const { move, outcome } = useMoveTask(linkName, prefix);
  const [held, setHeld] = useState<Held>();
  /** The last Task that was moved here, in any way. */
  const [moved, setMoved] = useState<string>();
  const [announcement, setAnnouncement] = useState("");
  const lifted = useRef<HTMLDivElement>(null);
  /** Where the card under the pointer was drawn when it was pressed. */
  const pressed = useRef<ReturnType<typeof getClientRect>>(undefined);
  /**
   * What has focus on a card that's moving. Without a control, the mouse moves
   * it, and it only has to be in sight.
   */
  const refocus = useRef<{ key: string; statusId: string; control?: string }>(
    undefined,
  );
  const helpId = useId();
  const isReadOnly = useIsReadOnly();

  const newest = useNewest<TaskList>(apiPaths.tasks(linkName, prefix));
  useHold(
    held !== undefined && !held.isDropped && !(newest && isLost(held, newest)),
  );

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
    // It went to where a filter hides it. Whenever it's back, that's old news.
    if (!tasks.some((task) => task.key === key)) refocus.current = undefined;
    const card = board.current?.querySelector<HTMLElement>(
      `[data-status="${statusId}"] [data-glides="${key}"]`,
    );
    if (!card) return;
    refocus.current = undefined;
    if (control) card.querySelector<HTMLElement>(control)?.focus();
    // What still had the focus doesn't scroll. Tests have no page to scroll.
    card.scrollIntoView?.({ block: "nearest" });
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

  const keepFocus = ({ key, by }: Pick<Held, "key" | "by">, { statusId }: Place) => {
    const control = by === "keyboard" ? "a" : undefined;
    refocus.current = { key, statusId, control };
  };

  function pickUp(key: string, by: Held["by"]) {
    const place = startPlace(key);
    setHeld({ key, place, by });
    setMoved(key);
    say("Picked up", key, place);
  }

  function hold(place: Place) {
    if (!held || samePlace(held.place, place)) return;
    setHeld({ ...held, place });
    if (held.by !== "keyboard") return;
    say("Moved", held.key, place);
    keepFocus(held, place);
  }

  function drop() {
    if (!held) return;
    if (isLost(held, { tasks, statuses })) return setHeld(undefined);
    const { key, place } = held;
    const start = startPlace(key);
    if (samePlace(place, start)) return putBack("Dropped");
    move(key, place, start.statusId);
    flushSync(() => setHeld({ ...held, isDropped: true }));
    latest.current.leaveAt("Dropped", held, place);
    setTimeout(() => setHeld(undefined));
  }

  /** Leaves what's held where it is without it, which others may have changed. */
  function putBack(verb: string, keepsFocus = true) {
    if (!held) return;
    // Now, so that what others did meanwhile shows before it's said.
    flushSync(() => setHeld(undefined));
    latest.current.leaveAt(verb, held, undefined, keepsFocus);
  }

  const cancel = (keepsFocus?: boolean) => putBack("Put back", keepsFocus);

  /**
   * Says where a Task is that was just let go, and gives it back its focus.
   * Unless it's gone, or a filter hides it now.
   */
  function leaveAt(
    verb: string,
    { key, by }: Held,
    place: Place | undefined,
    keepsFocus = true,
  ) {
    if (!tasks.some((task) => task.key === key)) return;
    const at = place ?? startPlace(key);
    if (!statuses.some(({ id }) => id === at.statusId)) return;
    say(verb, key, at);
    if (keepsFocus) keepFocus({ key, by }, at);
  }

  function dragMove({ active, collisions }: DragMoveEvent) {
    const over = collisions?.[0];
    if (!over) return;
    const statusId = String(over.id);
    const cards = [
      ...board.current!.querySelectorAll<HTMLElement>(
        `[data-status="${statusId}"] [data-glides]`,
      ),
    ].filter((card) => card.dataset.glides !== active.id);
    const position = countAbove(cards, over.data!.y);
    hold(placeIn(String(active.id), statusId, position));
  }

  function keyDown(event: KeyboardEvent, key: string) {
    if (!held) {
      if (event.key !== " ") return;
      event.preventDefault();
      pickUp(key, "keyboard");
      return;
    }
    if (held.by !== "keyboard") return;
    if (event.key === "Tab") return cancel();
    if (isLost(held, { tasks, statuses })) return cancel();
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
  const latest = useRef({ keyDown, leaveAt });
  useLayoutEffect(() => {
    latest.current = { keyDown, leaveAt };
  });
  const onKeyDown = useCallback(
    (event: KeyboardEvent, key: string) => latest.current.keyDown(event, key),
    [],
  );
  const moveFromMenu = (key: string, statusId: string) => {
    move(key, atBottom(statusId));
    refocus.current = { key, statusId, control: "button" };
    setMoved(key);
  };

  const sensors = useSensors(
    // A click that barely moves still opens the Task.
    useSensor(MouseSensor, { activationConstraint: { distance: 5 } }),
    // A swipe still scrolls. Holding a Task for a moment picks it up.
    useSensor(TouchSensor, {
      activationConstraint: { delay: 200, tolerance: 8 },
    }),
  );
  // A card that's still gliding is grabbed where it's seen, not where it belongs,
  // and glides on until the drag starts.
  const measuring = useMemo(
    () => ({
      draggable: {
        measure: (card: HTMLElement) => pressed.current ?? getClientRect(card),
      },
    }),
    [],
  );
  const dragged =
    held?.by === "pointer" &&
    !held.isDropped &&
    tasks.find(({ key }) => key === held.key);

  return (
    <MoveToMenu statuses={allStatuses} onMove={moveFromMenu}>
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
        measuring={measuring}
        collisionDetection={columnUnderPointer}
        onDragStart={({ active }) => pickUp(String(active.id), "pointer")}
        onDragMove={dragMove}
        onDragEnd={() => {
          letGo();
          drop();
        }}
        onDragCancel={() => {
          letGo();
          cancel();
        }}
        accessibility={{ announcements: SILENT }}
      >
        <div
          ref={board}
          role="group"
          aria-label="Board"
          data-sideways
          // So that the arrow keys can scroll it, also without any Tasks.
          tabIndex={0}
          // Whoever goes elsewhere can't move it by keyboard any more. In
          // another window they can, once they're back.
          onBlur={() => {
            if (held?.by !== "keyboard" || held.isDropped) return;
            if (document.hasFocus()) cancel(false);
          }}
          onPointerDownCapture={({ target }) => {
            const card = (target as Element).closest("[data-task]");
            pressed.current = card ? getClientRect(card) : undefined;
          }}
          className="isolate -mx-(--gutter) -mb-6 flex grow gap-2 overflow-x-auto overflow-y-hidden px-(--gutter) pb-4 focus-visible:-outline-offset-2"
        >
          {statuses.map((status) => (
            <Column
              key={status.id}
              status={status}
              tasks={columns.get(status.id) ?? NONE}
              held={held?.place.statusId === status.id ? held : undefined}
              linkName={linkName}
              helpId={helpId}
              onKeyDown={onKeyDown}
            />
          ))}
        </div>
        {/* Its card glides on from here, so this one can go at once. */}
        <DragOverlay dropAnimation={null}>
          {dragged && (
            <div
              ref={lifted}
              className="h-full cursor-grabbing rounded-lg bg-muted py-1.5 pr-1.5 pl-2.5 shadow-float outline-2 -outline-offset-2 outline-primary"
            >
              {/* As wide as beside the menu, so that it breaks the same. */}
              <p className="min-h-6 pr-7 font-medium pointer-coarse:min-h-9 pointer-coarse:pr-10">
                {dragged.title}
              </p>
              <CardDetails
                task={dragged}
                category={
                  allStatuses.find(({ id }) => id === dragged.statusId)!
                    .category
                }
              />
            </div>
          )}
        </DragOverlay>
      </DndContext>
      <GlideToPlace holder={board} moved={moved} lifted={lifted} />
    </MoveToMenu>
  );
}

/**
 * Also says how high on the screen the pointer is. The distance that events
 * have counts what the page scrolled too.
 */
const columnUnderPointer: CollisionDetection = (args) =>
  pointerWithin(args).map(({ id }) => ({
    id,
    data: { y: args.pointerCoordinates!.y },
  }));

const sortedHint = (sort: TaskSort) =>
  `Sorted by ${taskSorts[sort]}. You can move Tasks between columns. To reorder them in one, sort by Board Order.`;

/**
 * Letting go of a dragged card also counts as a click on its link, which would
 * open the Task. And for a moment, dnd-kit goes on undoing every selection. In
 * a field that someone types in by then, that would lose a key.
 */
function letGo() {
  const ignoreClick = (event: MouseEvent) => {
    event.preventDefault();
    event.stopPropagation();
  };
  const keepCaret = (event: Event) => {
    if (document.activeElement?.matches("input, textarea")) {
      event.stopPropagation();
    }
  };
  window.addEventListener("click", ignoreClick, { capture: true, once: true });
  window.addEventListener("selectionchange", keepCaret, true);
  // The click comes at once, or not at all. dnd-kit takes as long to stop, and
  // it began before this.
  setTimeout(() => {
    window.removeEventListener("click", ignoreClick, true);
    window.removeEventListener("selectionchange", keepCaret, true);
  }, 50);
}

/** The board says these itself, the same way for every way of moving. */
const SILENT = {
  onDragStart: () => undefined,
  onDragOver: () => undefined,
  onDragEnd: () => undefined,
  onDragCancel: () => undefined,
};

const NONE: TaskSummary[] = [];

type CardProps = {
  linkName: string;
  helpId: string;
  onKeyDown: (event: KeyboardEvent, key: string) => void;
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
      <ul className="relative">
        {tasks.map((task) => (
          <Card
            key={task.key}
            task={task}
            status={status}
            heldBy={
              task.key === held?.key && !held.isDropped ? held.by : undefined
            }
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
      data-glides={heldBy === "pointer" ? undefined : task.key}
      {...listeners}
      className={cn(
        !isReadOnly && "cursor-grab",
        "group relative touch-manipulation rounded-lg bg-muted py-1.5 pr-1.5 pl-2.5 select-none not-last:mb-1 hover:bg-accent",
        // Far down, only cards near the screen are drawn. For a moment they're
        // as high as this says, so those above aren't left out.
        "nth-[n+20]:[contain-intrinsic-size:auto_3.5rem] nth-[n+20]:[content-visibility:auto]",
        // With a pointer, the Task itself is under it, and this is its gap.
        heldBy === "pointer" &&
          "bg-transparent *:opacity-0 hover:bg-transparent",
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
  linkName,
  helpId,
  onKeyDown,
}: CardContentProps) {
  const isReadOnly = useIsReadOnly();

  return (
    <>
      <div className="flex items-start gap-1">
        <TaskLink
          href={`/${linkName}/${task.key}`}
          task={task}
          data-title
          draggable={false}
          aria-describedby={isReadOnly ? undefined : helpId}
          onKeyDown={(event) => {
            if (!isReadOnly) onKeyDown(event, task.key);
          }}
          className="min-w-0 flex-1 font-medium hover:underline"
        >
          {task.title}
        </TaskLink>
        {!isReadOnly && (
          <MoveToButton taskKey={task.key} statusId={status.id} />
        )}
      </div>
      <CardDetails task={task} category={status.category} />
    </>
  );
});

function CardDetails({
  task,
  category,
}: {
  task: TaskSummary;
  category: StatusCategory;
}) {
  return (
    <div className="flex items-center gap-1.5 text-sm text-muted-foreground">
      <span className="shrink-0">{task.key}</span>
      <TaskDetails
        task={task}
        category={category}
        isOnBoard
        className="grow gap-x-1.5"
      />
    </div>
  );
}
