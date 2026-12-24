"use client";

import Link from "next/link";
import { useId } from "react";

import { Message } from "@/components/form";
import { MoveToMenu } from "@/components/task/move-to-menu";
import { TaskDetails } from "@/components/task/task-details";
import { useMoveTask } from "@/components/task/use-move-task";
import { apiPaths } from "@/lib/api-paths";
import { placeAt } from "@/lib/board";
import { useLive } from "@/lib/use-live";
import type { TaskList as Tasks } from "@/server/data/tasks";

/** A Project's Tasks, grouped by Status in Board Order. */
export function TaskList({
  linkName,
  prefix,
}: {
  linkName: string;
  prefix: string;
}) {
  const { statuses, tasks } = useLive<Tasks>(apiPaths.tasks(linkName, prefix));
  const { move, problem } = useMoveTask(linkName, prefix);
  const id = useId();

  return (
    <>
      {problem && <Message kind="error">{problem}</Message>}
      {statuses.map((status) => {
        const inStatus = tasks.filter(({ statusId }) => statusId === status.id);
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
                  <MoveToMenu
                    taskKey={task.key}
                    statusId={status.id}
                    statuses={statuses}
                    onMove={(key, statusId) =>
                      move(key, placeAt(tasks, key, statusId, Infinity))
                    }
                  />
                </li>
              ))}
            </ul>
          </section>
        );
      })}
    </>
  );
}
