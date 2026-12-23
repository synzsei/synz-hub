"use client";

import Link from "next/link";
import { useId } from "react";

import { ProjectProgress } from "@/components/project/project-progress";
import { TaskDetails } from "@/components/task/task-details";
import { apiPaths } from "@/lib/api-paths";
import { progress } from "@/lib/progress";
import type { StatusCategory } from "@/lib/project-rules";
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
  const id = useId();

  const counts: Partial<Record<StatusCategory, number>> = {};
  for (const { id, category } of statuses) {
    const count = tasks.filter(({ statusId }) => statusId === id).length;
    counts[category] = (counts[category] ?? 0) + count;
  }

  const sections = statuses.map((status) => {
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
            <li key={task.key}>
              <Link
                href={`/${linkName}/${task.key}`}
                className="flex items-baseline gap-3 py-2 hover:underline"
              >
                <span className="shrink-0 text-sm text-muted-foreground">
                  {task.key}
                </span>
                <span className="min-w-0 break-words">{task.title}</span>
                <TaskDetails task={task} category={status.category} />
              </Link>
            </li>
          ))}
        </ul>
      </section>
    );
  });

  return (
    <>
      <ProjectProgress progress={progress(counts)} />
      {sections}
    </>
  );
}
