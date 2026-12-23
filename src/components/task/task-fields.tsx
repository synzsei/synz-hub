"use client";

import { useState } from "react";

import { Message, SelectField, TextField } from "@/components/form";
import { useIsReadOnly } from "@/components/read-only";
import { DueDate } from "@/components/task/task-details";
import { Button } from "@/components/ui/button";
import { apiPaths } from "@/lib/api-paths";
import { dayProblem } from "@/lib/days";
import { taskEdits } from "@/lib/task-edits";
import { priorities, type Priority, priorityNames } from "@/lib/task-rules";
import { useInstantChange } from "@/lib/use-change";
import type { Task } from "@/server/data/tasks";

/** The fields of a Task that are saved as soon as something is chosen. */
export function TaskFields({
  linkName,
  task,
}: {
  linkName: string;
  task: Pick<
    Task,
    | "key"
    | "status"
    | "statuses"
    | "assignee"
    | "members"
    | "priority"
    | "dueDate"
  > & { project: { prefix: string } };
}) {
  const isReadOnly = useIsReadOnly();
  const { change, outcome } = useInstantChange();
  const save = (
    fields: object,
    shown: Parameters<typeof taskEdits>[2],
  ): Promise<boolean> =>
    change({
      method: "PATCH",
      path: apiPaths.task(linkName, task.key),
      fields,
      edits: taskEdits(linkName, task, shown),
    });

  const { status, statuses, assignee, members, priority, dueDate } = task;
  const isFormer =
    assignee && !members.some(({ userId }) => userId === assignee.userId);

  return (
    <fieldset
      disabled={isReadOnly}
      aria-label="Fields"
      className="flex min-w-0 flex-col gap-3"
    >
      {outcome && <Message {...outcome} />}
      <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,12rem),1fr))] gap-3">
        <SelectField
          label="Status"
          name="status"
          value={status.id}
          onChange={(event) => {
            const statusId = event.target.value;
            const status = statuses.find(({ id }) => id === statusId)!;
            save({ statusId }, { status });
          }}
        >
          {statuses.map(({ id, name }) => (
            <option key={id} value={id}>
              {name}
            </option>
          ))}
        </SelectField>
        <SelectField
          label="Assignee"
          name="assignee"
          value={assignee?.userId ?? ""}
          onChange={(event) => {
            const assigneeId = event.target.value || null;
            const chosen = members.find(({ userId }) => userId === assigneeId);
            save({ assigneeId }, { assignee: chosen ?? null });
          }}
        >
          <option value="">Nobody</option>
          {isFormer && (
            <option value={assignee.userId}>
              {assignee.name} (Former Member)
            </option>
          )}
          {members.map(({ userId, name }) => (
            <option key={userId} value={userId}>
              {name}
            </option>
          ))}
        </SelectField>
        <SelectField
          label="Priority"
          name="priority"
          value={priority}
          onChange={(event) => {
            const priority = event.target.value as Priority;
            save({ priority }, { priority });
          }}
        >
          {priorities.map((priority) => (
            <option key={priority} value={priority}>
              {priorityNames[priority]}
            </option>
          ))}
        </SelectField>
        <DueDateField
          dueDate={dueDate}
          onSave={(dueDate) => save({ dueDate }, { dueDate })}
        />
      </div>
      {dueDate && (
        <p className="text-sm text-muted-foreground">
          Due <DueDate dueDate={dueDate} category={status.category} />
        </p>
      )}
    </fieldset>
  );
}

function DueDateField({
  dueDate,
  onSave,
}: {
  dueDate: string | null;
  onSave: (dueDate: string | null) => void;
}) {
  /** While someone types a day, it stays as they typed it. */
  const [typed, setTyped] = useState<string>();

  return (
    <div className="flex items-end gap-2">
      <TextField
        label="Due Date"
        name="dueDate"
        type="date"
        // Also while the focus is on the button that opens the calendar.
        className="focus-within:outline-2 focus-within:outline-offset-1 focus-within:outline-primary"
        required={false}
        value={typed ?? dueDate ?? ""}
        onChange={(event) => {
          const chosen = event.target.value;
          setTyped(chosen);
          // While someone types a year, it's an invalid day until the end.
          if (chosen !== dueDate && !dayProblem(chosen)) onSave(chosen);
        }}
        onBlur={() => setTyped(undefined)}
      />
      {dueDate && (
        <Button variant="outline" onClick={() => onSave(null)}>
          Clear<span className="sr-only"> the Due Date</span>
        </Button>
      )}
    </div>
  );
}
