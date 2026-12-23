"use client";

import { type ComponentProps, useState } from "react";

import { Message, SelectField, TextField } from "@/components/form";
import { DueDate } from "@/components/task/task-details";
import { Button } from "@/components/ui/button";
import { apiPaths } from "@/lib/api-paths";
import { dayProblem } from "@/lib/days";
import { priorities, priorityNames } from "@/lib/task-rules";
import { NO_CONNECTION, useChange } from "@/lib/use-change";
import type { Task } from "@/server/data/tasks";

/** The fields of a Task that are saved as soon as something is chosen. */
export function TaskFields({
  linkName,
  taskKey,
  task,
}: {
  linkName: string;
  taskKey: string;
  task: Task;
}) {
  const change = useChange("PATCH", apiPaths.task(linkName, taskKey));
  const [outcome, setOutcome] = useState<ComponentProps<typeof Message>>();

  // The next field can be chosen while the one before is still being saved.
  async function save(fields: object, name: string) {
    setOutcome(undefined);
    const problem = await change(fields).catch(() => NO_CONNECTION);
    setOutcome(
      problem
        ? { kind: "error", children: problem }
        : { kind: "info", children: `The ${name} is saved.` },
    );
  }

  const { status, statuses, assignee, members, priority, dueDate } = task;
  const isFormer =
    assignee && !members.some(({ userId }) => userId === assignee.userId);

  return (
    <div className="flex flex-col gap-3">
      {outcome && <Message {...outcome} />}
      <div className="grid gap-3 sm:grid-cols-2">
        <SelectField
          label="Status"
          name="status"
          value={status.id}
          onChange={(event) => save({ statusId: event.target.value }, "Status")}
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
          onChange={(event) =>
            save({ assigneeId: event.target.value || null }, "Assignee")
          }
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
          onChange={(event) =>
            save({ priority: event.target.value }, "Priority")
          }
        >
          {priorities.map((priority) => (
            <option key={priority} value={priority}>
              {priorityNames[priority]}
            </option>
          ))}
        </SelectField>
        <DueDateField
          key={dueDate}
          dueDate={dueDate}
          onSave={(dueDate) => save({ dueDate }, "Due Date")}
        />
      </div>
      {dueDate && (
        <p className="text-sm text-muted-foreground">
          Due <DueDate dueDate={dueDate} category={status.category} />
        </p>
      )}
    </div>
  );
}

function DueDateField({
  dueDate,
  onSave,
}: {
  dueDate: string | null;
  onSave: (dueDate: string | null) => void;
}) {
  const [day, setDay] = useState(dueDate ?? "");

  return (
    <div className="flex items-end gap-2">
      <TextField
        label="Due Date"
        name="dueDate"
        type="date"
        required={false}
        value={day}
        onChange={(event) => {
          const chosen = event.target.value;
          setDay(chosen);
          // While someone types a year, it's an invalid day until the end.
          if (chosen !== dueDate && !dayProblem(chosen)) onSave(chosen);
        }}
      />
      {dueDate && (
        <Button variant="outline" onClick={() => onSave(null)}>
          Clear<span className="sr-only"> the Due Date</span>
        </Button>
      )}
    </div>
  );
}
