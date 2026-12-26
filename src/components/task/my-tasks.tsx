"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useMemo, useState } from "react";

import { ProjectDot } from "@/components/project/project-color";
import { StatusMark } from "@/components/project/status-mark";
import { NoRows, Row, Rows } from "@/components/rows";
import { TaskDetails } from "@/components/task/task-details";
import { TaskFields } from "@/components/task/task-fields";
import { TaskFilterBar } from "@/components/task/task-filter-bar";
import { Button } from "@/components/ui/button";
import { InPlace } from "@/components/in-place";
import { apiPaths } from "@/lib/api-paths";
import {
  dueChoices,
  fitsFilters,
  priorityChoices,
  sortTasks,
} from "@/lib/task-filters";
import type { StatusCategory } from "@/lib/project-rules";
import { isOpen } from "@/lib/task-rules";
import { useLive } from "@/lib/use-live";
import { useTaskFilters } from "@/lib/use-task-filters";
import { useToday } from "@/lib/use-today";
import type { MyTasks as Tasks } from "@/server/data/tasks";

/** Every Task assigned to the viewer, across Projects. */
export function MyTasks({ linkName }: { linkName: string }) {
  const { projects, tasks, members } = useLive<Tasks>(
    apiPaths.myTasks(linkName),
  );
  const filters = useTaskFilters(useChoices(projects));
  const { chosen, sort } = filters;
  const withFinished = useSearchParams().get("finished") === "show";
  const today = useToday();
  /** The key of the Task whose fields are open. */
  const [open, setOpen] = useState<string>();

  const known = tasks.flatMap((task) => {
    const project = projects.find(({ prefix }) => prefix === task.prefix);
    const status = project?.statuses.find(({ id }) => id === task.statusId);
    return project && status ? [{ ...task, project, status }] : [];
  });
  const isFinished = ({ status }: (typeof known)[number]) =>
    !isOpen(status.category);
  // Someone who filters by a finished Status wants to see those.
  const asksForFinished = projects.some(({ statuses }) =>
    statuses.some(
      ({ name, category }) => !isOpen(category) && chosen.status.includes(name),
    ),
  );
  const shown = sortTasks(
    known.filter(
      (task) =>
        // The open one stays while someone edits it.
        task.key === open ||
        ((withFinished || asksForFinished || !isFinished(task)) &&
          (chosen.project.length === 0 ||
            chosen.project.includes(task.prefix)) &&
          fitsFilters(task, task.status, { ...chosen, assignee: [] }, today)),
    ),
    sort,
  );
  const finished = known.filter(isFinished).length;

  return (
    <>
      <TaskFilterBar
        filters={filters}
        labels={{
          project: "Project",
          status: "Status",
          priority: "Priority",
          due: "Due Date",
        }}
        unsorted="Project"
      />
      {finished > 0 && !asksForFinished && (
        <Button
          variant="outline"
          size="sm"
          className="self-start"
          aria-pressed={withFinished}
          onClick={() => filters.set("finished", withFinished ? [] : ["show"])}
        >
          {withFinished ? "Hide" : "Show"} {finished} finished
        </Button>
      )}
      {shown.length === 0 && (
        <NoRows>
          {filters.isFiltered
            ? "No Tasks fit these filters."
            : "Nothing to do. Tasks assigned to you show up here."}
        </NoRows>
      )}
      <Rows aria-label="My Tasks">
        {shown.map((task) => {
          const isEditing = task.key === open;
          return (
            <Row key={task.key} className="flex flex-col gap-3">
              <div className="flex items-center gap-2">
                <ProjectDot color={task.project.color} />
                <span className="sr-only">{task.project.name}</span>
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
                    task={{ ...task, assignee: null }}
                    category={task.status.category}
                    className="ml-auto"
                  />
                </Link>
                <span className="flex max-w-1/3 items-center gap-1.5 text-sm">
                  <StatusMark category={task.status.category} />
                  <span className="min-w-0">{task.status.name}</span>
                </span>
                <Button
                  variant="outline"
                  size="sm"
                  aria-expanded={isEditing}
                  onClick={() => setOpen(isEditing ? undefined : task.key)}
                >
                  {isEditing ? "Close" : "Edit"}
                  <span className="sr-only"> {task.key}</span>
                </Button>
              </div>
              <InPlace isOpen={isEditing}>
                <TaskFields
                  linkName={linkName}
                  task={{ ...task, statuses: task.project.statuses, members }}
                />
              </InPlace>
            </Row>
          );
        })}
      </Rows>
    </>
  );
}

function useChoices(projects: Tasks["projects"]) {
  return useMemo(() => {
    const statuses = new Map<string, StatusCategory | undefined>();
    for (const { name, category } of projects.flatMap((p) => p.statuses)) {
      const isSame = !statuses.has(name) || statuses.get(name) === category;
      statuses.set(name, isSame ? category : undefined);
    }
    return {
      project: projects.map(({ prefix, name }) => ({
        value: prefix,
        label: name,
      })),
      // Projects can have a Status with the same name, which is one choice. It
      // has no mark if they don't agree on its category.
      status: Array.from(statuses, ([name, category]) => ({
        value: name,
        label: name,
        category,
      })),
      priority: priorityChoices,
      due: [...dueChoices],
    };
  }, [projects]);
}
