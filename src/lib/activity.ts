import { formatDay } from "@/lib/days";
import { type Priority, priorityNames } from "@/lib/task-rules";
import type { ActivityEntry } from "@/server/data/timeline";

/**
 * What someone did, to read after their name, such as "moved this from Todo to
 * Done".
 */
export function describeActivity(
  { field, oldValue, newValue }: Omit<ActivityEntry, "by" | "at">,
  today: string | null,
): string {
  switch (field) {
    case "created":
      return "created this Task";
    case "title":
      return `renamed this from “${oldValue}” to “${newValue}”`;
    case "description":
      return "edited the description";
    case "status":
    case "project":
      return `moved this from ${oldValue} to ${newValue}`;
    case "assignee":
      if (!newValue) return `unassigned ${oldValue}`;
      return oldValue
        ? `reassigned this from ${oldValue} to ${newValue}`
        : `assigned this to ${newValue}`;
    case "priority": {
      const name = (value: string | null) => priorityNames[value as Priority];
      return `changed the Priority from ${name(oldValue)} to ${name(newValue)}`;
    }
    case "due date": {
      if (!newValue) return "removed the Due Date";
      const day = formatDay(newValue, today);
      return oldValue
        ? `changed the Due Date from ${formatDay(oldValue, today)} to ${day}`
        : `set the Due Date to ${day}`;
    }
  }
}
