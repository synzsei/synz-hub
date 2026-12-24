"use client";

import Link from "next/link";
import { useId } from "react";

import { Message } from "@/components/form";
import { useIsReadOnly } from "@/components/read-only";
import { MoveToMenu } from "@/components/task/move-to-menu";
import type { ShownTasks } from "@/components/task/project-tasks";
import { TaskDetails } from "@/components/task/task-details";
import { useMoveTask } from "@/components/task/use-move-task";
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
      {outcome && <Message {...outcome} />}
      {statuses.map((status) => {
        const inStatus = sortTasks(
          tasks.filter(({ statusId }) => statusId === status.id),
          sort,
        );
        return (
          <section key={status.id} aria-labelledby={`${id}-${status.id}`}>
            <h2 id={`${id}-${status.id}`} className="font-medium">
              {status.name}{" "}
              <span className="font-normal text-muted-foreground">
                {inStatus.length}
              </span>
            </h2>
            <ul className="divide-y">
              {inStatus.map((task) => (
                <li key={task.key} className="flex items-center gap-2 py-1.5">
                  <Link
                    href={`/${linkName}/${task.key}`}
                    prefetch={false}
                    className="flex min-w-0 flex-1 flex-wrap items-baseline gap-x-3 hover:underline"
                  >
                    <span className="shrink-0 text-sm text-muted-foreground">
                      {task.key}
                    </span>
                    <span className="min-w-0 break-words">{task.title}</span>
                    <TaskDetails task={task} category={status.category} />
                  </Link>
                  {!isReadOnly && (
                    <MoveToMenu
                      taskKey={task.key}
                      statusId={status.id}
                      statuses={allStatuses}
                      onMove={(key, statusId) => move(key, atBottom(statusId))}
                    />
                  )}
                </li>
              ))}
            </ul>
          </section>
        );
      })}
    </>
  );
}
