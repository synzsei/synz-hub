"use client";

import { ClockIcon } from "lucide-react";

import { Avatar } from "@/components/avatar";
import { useIsReadOnly } from "@/components/read-only";
import { PriorityLabel } from "@/components/task/priority-label";
import { formatDay } from "@/lib/days";
import type { StatusCategory } from "@/lib/project-rules";
import { isDueToday, isOverdue, type Priority } from "@/lib/task-rules";
import { useToday } from "@/lib/use-today";
import { cn } from "@/lib/utils";

export function DueDate({
  dueDate,
  category,
  hidesWord,
}: {
  dueDate: string;
  category: StatusCategory;
  /** Shows a clock for Overdue, and leaves the word to screen readers. */
  hidesWord?: boolean;
}) {
  const today = useToday();
  const isArchived = useIsReadOnly();

  if (today && isDueToday({ dueDate }, category, today, isArchived)) {
    return (
      <time
        dateTime={dueDate}
        className="rounded-sm bg-today px-1.5 font-semibold text-today-foreground"
      >
        Today
      </time>
    );
  }
  const day = <time dateTime={dueDate}>{formatDay(dueDate, today)}</time>;
  if (!today || !isOverdue({ dueDate }, category, today, isArchived)) {
    return day;
  }
  return (
    <span
      className={cn(
        "font-semibold text-destructive",
        hidesWord && "whitespace-nowrap",
      )}
    >
      {hidesWord && (
        <ClockIcon
          aria-hidden
          className="mr-1 inline-block size-3.5 stroke-[2.5] align-[-2px]"
        />
      )}
      <span className={hidesWord ? "sr-only" : undefined}>Overdue: </span>
      {day}
    </span>
  );
}

/** A Task's Priority, Due Date and Assignee on one line, leaving out the unset. */
export function TaskDetails({
  task: { priority, dueDate, assignee },
  category,
  isOnBoard,
  className,
}: {
  task: {
    priority: Priority;
    dueDate: string | null;
    assignee: { name: string } | null;
  };
  category: StatusCategory;
  /** Shows icons in place of words, because a column is narrow. */
  isOnBoard?: boolean;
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
      {priority !== "none" && (
        <PriorityLabel priority={priority} hidesWord={isOnBoard} />
      )}
      {dueDate && (
        <DueDate dueDate={dueDate} category={category} hidesWord={isOnBoard} />
      )}
      {assignee && (
        <Avatar
          name={assignee.name}
          // The card under the pointer gets the color that this has.
          className={cn("ml-auto", isOnBoard && "group-hover:bg-card")}
        />
      )}
    </span>
  );
}
