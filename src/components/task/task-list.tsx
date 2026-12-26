"use client";

import Link from "next/link";
import { useId } from "react";

import { Message } from "@/components/form";
import { InPlace } from "@/components/in-place";
import { StatusHeading } from "@/components/project/status-heading";
import { useIsReadOnly } from "@/components/read-only";
import { Row, Rows } from "@/components/rows";
import { MoveToMenu } from "@/components/task/move-to-menu";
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
}: ShownTasks) {
  const { move, outcome } = useMoveTask(linkName, prefix);
  const id = useId();
  const isReadOnly = useIsReadOnly();

  return (
    <>
      <InPlace>{outcome && <Message {...outcome} />}</InPlace>
      <div className="flex flex-col gap-2">
        {statuses.map((status) => {
          const inStatus = sortTasks(
            tasks.filter(({ statusId }) => statusId === status.id),
            sort,
          );
          return (
            <section
              key={status.id}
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
                  <Row key={task.key} className="flex items-center gap-2">
                    <Link
                      href={`/${linkName}/${task.key}`}
                      prefetch={false}
                      className="flex min-w-0 flex-1 flex-wrap items-center gap-x-3 hover:underline"
                    >
                      <span className="shrink-0 text-sm text-muted-foreground">
                        {task.key}
                      </span>
                      <span className="min-w-0 font-medium">{task.title}</span>
                      <TaskDetails
                        task={task}
                        category={status.category}
                        className="ml-auto"
                      />
                    </Link>
                    {!isReadOnly && (
                      <MoveToMenu
                        taskKey={task.key}
                        statusId={status.id}
                        statuses={allStatuses}
                        onMove={(key, statusId) =>
                          move(key, atBottom(statusId))
                        }
                      />
                    )}
                  </Row>
                ))}
              </Rows>
            </section>
          );
        })}
      </div>
    </>
  );
}
