"use client";

import { useId, useState } from "react";

import { Message } from "@/components/form";
import { GlideToPlace } from "@/components/glide-to-place";
import { InPlace } from "@/components/in-place";
import { StatusHeading } from "@/components/project/status-heading";
import { useIsReadOnly } from "@/components/read-only";
import { Row, Rows } from "@/components/rows";
import { TaskLink } from "@/components/task/growing-task";
import { MoveToButton, MoveToMenu } from "@/components/task/move-to-menu";
import type { ShownTasks } from "@/components/task/project-tasks";
import { TaskDetails } from "@/components/task/task-details";
import { useMoveTask } from "@/components/task/use-move-task";
import { panel } from "@/components/ui/card";
import { atBottom } from "@/lib/board";
import { sortTasks } from "@/lib/task-filters";

/** A Project's Tasks, grouped by Status. */
export function TaskList({
  linkName,
  prefix,
  statuses,
  allStatuses,
  tasks,
  sort,
  holder,
}: ShownTasks) {
  const { move, outcome } = useMoveTask(linkName, prefix);
  /** The last Task that was moved here. */
  const [moved, setMoved] = useState<string>();
  const id = useId();
  const isReadOnly = useIsReadOnly();

  return (
    <MoveToMenu
      statuses={allStatuses}
      onMove={(key, statusId) => {
        move(key, atBottom(statusId));
        setMoved(key);
      }}
    >
      <InPlace>{outcome && <Message {...outcome} />}</InPlace>
      <div
        ref={holder}
        // A Task that comes from the board starts further to the right.
        className="relative flex flex-col gap-2 overflow-x-clip"
      >
        {statuses.map((status) => {
          const inStatus = sortTasks(
            tasks.filter(({ statusId }) => statusId === status.id),
            sort,
          );
          return (
            <section
              key={status.id}
              data-glides={status.id}
              aria-labelledby={`${id}-${status.id}`}
              className={panel}
            >
              <StatusHeading
                id={`${id}-${status.id}`}
                status={status}
                count={inStatus.length}
              />
              <Rows within="panel" className="*:py-1.5">
                {inStatus.map((task) => (
                  <Row
                    key={task.key}
                    data-glides={task.key}
                    className="flex items-center gap-2"
                  >
                    <TaskLink
                      href={`/${linkName}/${task.key}`}
                      statusId={status.id}
                      className="flex min-w-0 flex-1 flex-wrap items-center gap-x-3 hover:underline"
                    >
                      <span className="shrink-0 text-sm text-muted-foreground">
                        {task.key}
                      </span>
                      <span data-title className="min-w-0 font-medium">
                        {task.title}
                      </span>
                      <TaskDetails
                        task={task}
                        category={status.category}
                        className="ml-auto"
                      />
                    </TaskLink>
                    {!isReadOnly && (
                      <MoveToButton taskKey={task.key} statusId={status.id} />
                    )}
                  </Row>
                ))}
              </Rows>
            </section>
          );
        })}
      </div>
      <GlideToPlace holder={holder} moved={moved} />
    </MoveToMenu>
  );
}
