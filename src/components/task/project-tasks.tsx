"use client";

import { useState } from "react";

import { ProjectProgress } from "@/components/project/project-progress";
import { TaskBoard } from "@/components/task/task-board";
import { TaskList } from "@/components/task/task-list";
import { Button } from "@/components/ui/button";
import { apiPaths } from "@/lib/api-paths";
import { progress } from "@/lib/progress";
import type { StatusCategory } from "@/lib/project-rules";
import {
  type ProjectView,
  projectViews,
  rememberProjectView,
} from "@/lib/project-view";
import { useLive } from "@/lib/use-live";
import type { TaskList as Tasks } from "@/server/data/tasks";

const NAMES: Record<ProjectView, string> = { board: "Board", list: "List" };

/** A Project's Tasks, as a board or a list. */
export function ProjectTasks({
  linkName,
  prefix,
  initialView,
}: {
  linkName: string;
  prefix: string;
  initialView: ProjectView;
}) {
  const [view, setView] = useState(initialView);
  const View = view === "board" ? TaskBoard : TaskList;

  function choose(view: ProjectView) {
    setView(view);
    rememberProjectView(view);
  }

  return (
    <>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <div role="group" aria-label="View" className="flex gap-1">
          {projectViews.map((choice) => (
            <Button
              key={choice}
              variant={choice === view ? "secondary" : "ghost"}
              size="sm"
              aria-pressed={choice === view}
              onClick={() => choose(choice)}
            >
              {NAMES[choice]}
            </Button>
          ))}
        </div>
        <Progress linkName={linkName} prefix={prefix} />
      </div>
      <View linkName={linkName} prefix={prefix} />
    </>
  );
}

function Progress({ linkName, prefix }: { linkName: string; prefix: string }) {
  const { statuses, tasks } = useLive<Tasks>(apiPaths.tasks(linkName, prefix));
  const counts: Partial<Record<StatusCategory, number>> = {};
  for (const { id, category } of statuses) {
    const count = tasks.filter(({ statusId }) => statusId === id).length;
    counts[category] = (counts[category] ?? 0) + count;
  }
  return <ProjectProgress progress={progress(counts)} />;
}
