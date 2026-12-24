"use client";

import { useIsReadOnly } from "@/components/read-only";
import { formatDay } from "@/lib/days";
import type { StatusCategory } from "@/lib/project-rules";
import { isOverdue, type Priority, priorityNames } from "@/lib/task-rules";
import { useToday } from "@/lib/use-today";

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
    <span className={overdue ? "font-medium text-destructive" : undefined}>
      {overdue && "Overdue: "}
      <time dateTime={dueDate}>{formatDay(dueDate, today)}</time>
    </span>
  );
}

/** A Task's Priority, Due Date and Assignee on one line, leaving out the unset. */
export function TaskDetails({
  task: { priority, dueDate, assignee },
  category,
}: {
  task: {
    priority: Priority;
    dueDate: string | null;
    assignee: { name: string } | null;
  };
  category: StatusCategory;
}) {
  if (priority === "none" && !dueDate && !assignee) return null;
  return (
    <span className="ml-auto flex shrink-0 flex-wrap justify-end gap-x-3 text-sm text-muted-foreground">
      {priority !== "none" && <span>{priorityNames[priority]}</span>}
      {dueDate && <DueDate dueDate={dueDate} category={category} />}
      {assignee && <span>{assignee.name}</span>}
    </span>
  );
}
