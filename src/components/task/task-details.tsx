"use client";

import { Avatar } from "@/components/avatar";
import { useIsReadOnly } from "@/components/read-only";
import { PriorityLabel } from "@/components/task/priority-label";
import { formatDay } from "@/lib/days";
import type { StatusCategory } from "@/lib/project-rules";
import { isOverdue, type Priority } from "@/lib/task-rules";
import { useToday } from "@/lib/use-today";
import { cn } from "@/lib/utils";

export function DueDate({
  dueDate,
  category,
}: {
  dueDate: string;
  category: StatusCategory;
}) {
  const today = useToday();
  const isArchived = useIsReadOnly();
  const overdue =
    today !== null && isOverdue({ dueDate }, category, today, isArchived);

  return (
    <span className={overdue ? "font-semibold text-destructive" : undefined}>
      {overdue && "Overdue: "}
      <time dateTime={dueDate}>{formatDay(dueDate, today)}</time>
    </span>
  );
}

/** A Task's Priority, Due Date and Assignee on one line, leaving out the unset. */
export function TaskDetails({
  task: { priority, dueDate, assignee },
  category,
  className,
}: {
  task: {
    priority: Priority;
    dueDate: string | null;
    assignee: { name: string } | null;
  };
  category: StatusCategory;
  className?: string;
}) {
  if (priority === "none" && !dueDate && !assignee) return null;
  return (
    <span
      className={cn(
        "flex flex-wrap items-center gap-x-2 text-sm text-muted-foreground",
        className,
      )}
    >
      {priority !== "none" && <PriorityLabel priority={priority} />}
      {dueDate && <DueDate dueDate={dueDate} category={category} />}
      {assignee && <Avatar name={assignee.name} className="ml-auto" />}
    </span>
  );
}
