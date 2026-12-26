"use client";

import {
  type RefObject,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import { Glide, GlideItem } from "@/components/glide";
import { GlideToPlace } from "@/components/glide-to-place";
import { InPlace } from "@/components/in-place";
import { ArchiveNotice } from "@/components/project/archive-notice";
import { ProjectProgress } from "@/components/project/project-progress";
import { ReadOnly } from "@/components/read-only";
import { CreateTaskForm } from "@/components/task/create-task-form";
import { TaskBoard } from "@/components/task/task-board";
import { TaskFilterBar } from "@/components/task/task-filter-bar";
import { TaskList } from "@/components/task/task-list";
import { apiPaths } from "@/lib/api-paths";
import { progress } from "@/lib/progress";
import type { StatusCategory } from "@/lib/project-rules";
import {
  type ProjectView,
  projectViews,
  rememberProjectView,
} from "@/lib/project-view";
import {
  dueChoices,
  fitsFilters,
  NOBODY,
  priorityChoices,
  type TaskSort,
} from "@/lib/task-filters";
import { returnToPlace } from "@/lib/opened-task";
import { useLive } from "@/lib/use-live";
import { useProject } from "@/lib/use-project";
import { useTaskFilters } from "@/lib/use-task-filters";
import { useToday } from "@/lib/use-today";
import type { Status } from "@/server/data/projects";
import type { TaskList as Tasks, TaskSummary } from "@/server/data/tasks";

const NAMES: Record<ProjectView, string> = { board: "Board", list: "List" };

/** What the board and the list show of a Project. */
export type ShownTasks = {
  linkName: string;
  prefix: string;
  /** Those that aren't filtered out. */
  statuses: Status[];
  allStatuses: Status[];
  /** Those that aren't filtered out, in Board Order. */
  tasks: TaskSummary[];
  sort: TaskSort | null;
  /** What holds the Tasks. It's shared, so that they glide from one to the other. */
  holder: RefObject<HTMLDivElement | null>;
};

/** A Project's Tasks, as a board or a list, with a form to add one. */
export function ProjectTasks({
  linkName,
  prefix,
  initialView,
}: {
  linkName: string;
  prefix: string;
  initialView: ProjectView;
}) {
  useLayoutEffect(returnToPlace, []);
  const [view, setView] = useState(initialView);
  const View = view === "board" ? TaskBoard : TaskList;
  const { isArchived } = useProject(linkName, prefix);
  const list = useLive<Tasks>(apiPaths.tasks(linkName, prefix));
  const filters = useTaskFilters(useChoices(list));
  const today = useToday();
  const holder = useRef<HTMLDivElement>(null);
  const shown = useMemo(() => {
    const { chosen } = filters;
    const statusOf = new Map(
      list.statuses.map((status) => [status.id, status]),
    );
    return {
      statuses: list.statuses.filter(
        ({ name }) =>
          chosen.status.length === 0 || chosen.status.includes(name),
      ),
      tasks: list.tasks.filter((task) => {
        const status = statusOf.get(task.statusId);
        return status && fitsFilters(task, status, chosen, today, isArchived);
      }),
    };
  }, [list, filters, today, isArchived]);

  function choose(view: ProjectView) {
    setView(view);
    rememberProjectView(view);
  }

  return (
    <ReadOnly isReadOnly={isArchived}>
      {isArchived ? (
        <ArchiveNotice linkName={linkName} prefix={prefix} />
      ) : (
        <CreateTaskForm linkName={linkName} prefix={prefix} />
      )}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <Glide
          role="group"
          aria-label="View"
          className="flex gap-0.5 rounded-lg border bg-card p-0.5"
        >
          {projectViews.map((choice) => (
            <GlideItem
              key={choice}
              isChosen={choice === view}
              render={
                <button
                  type="button"
                  aria-pressed={choice === view}
                  onClick={() => choose(choice)}
                />
              }
              className="min-h-control-sm px-2.5 py-0.5 text-sm font-medium data-chosen:font-semibold"
            >
              {NAMES[choice]}
            </GlideItem>
          ))}
        </Glide>
        <TaskFilterBar
          filters={filters}
          labels={{
            status: "Status",
            assignee: "Assignee",
            priority: "Priority",
            due: "Due Date",
          }}
          unsorted="Board Order"
        />
        <Progress list={list} />
      </div>
      <InPlace>
        {filters.isFiltered && (
          <p role="status" className="text-sm text-muted-foreground">
            {shown.tasks.length} of {list.tasks.length} Tasks fit the filters.
          </p>
        )}
      </InPlace>
      <View
        linkName={linkName}
        prefix={prefix}
        sort={filters.sort}
        allStatuses={list.statuses}
        holder={holder}
        {...shown}
      />
      <GlideToPlace holder={holder} />
    </ReadOnly>
  );
}

function useChoices({ statuses, members, tasks }: Tasks) {
  return useMemo(() => {
    // Finished Tasks can still name a Former Member.
    const people = new Map(members.map(({ userId, name }) => [userId, name]));
    for (const { assignee } of tasks) {
      if (assignee) people.set(assignee.userId, assignee.name);
    }
    return {
      status: statuses.map(({ name, category }) => ({
        value: name,
        label: name,
        category,
      })),
      assignee: [
        { value: NOBODY, label: "Nobody" },
        ...Array.from(people, ([value, label]) => ({ value, label })),
      ],
      priority: priorityChoices,
      due: [...dueChoices],
    };
  }, [statuses, members, tasks]);
}

function Progress({ list: { statuses, tasks } }: { list: Tasks }) {
  const counts: Partial<Record<StatusCategory, number>> = {};
  for (const { id, category } of statuses) {
    const count = tasks.filter(({ statusId }) => statusId === id).length;
    counts[category] = (counts[category] ?? 0) + count;
  }
  return <ProjectProgress progress={progress(counts)} />;
}
