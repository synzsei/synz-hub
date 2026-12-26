"use client";

import { useState } from "react";

import { Message, TextField } from "@/components/form";
import { InPlace } from "@/components/in-place";
import { MenuField } from "@/components/menu-field";
import { StatusMark } from "@/components/project/status-mark";
import { useIsReadOnly } from "@/components/read-only";
import { UrgentMark } from "@/components/task/priority-label";
import { DueDate } from "@/components/task/task-details";
import { Button } from "@/components/ui/button";
import { apiPaths } from "@/lib/api-paths";
import { dayProblem } from "@/lib/days";
import { taskEdits } from "@/lib/task-edits";
import { priorities, priorityNames } from "@/lib/task-rules";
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
      <InPlace>{outcome && <Message {...outcome} />}</InPlace>
      <div className="flex flex-wrap gap-3 *:flex-1 *:basis-44">
        <MenuField
          label="Status"
          value={status.id}
          choices={statuses.map(({ id, name, category }) => ({
            value: id,
            name,
            mark: <StatusMark category={category} />,
          }))}
          onChoose={(statusId) => {
            const status = statuses.find(({ id }) => id === statusId)!;
            save({ statusId }, { status });
          }}
        />
        <MenuField
          label="Assignee"
          value={assignee?.userId ?? ""}
          choices={[
            { value: "", name: "Nobody" },
            ...(isFormer
              ? [
                  {
                    value: assignee.userId,
                    name: `${assignee.name} (Former Member)`,
                  },
                ]
              : []),
            ...members.map(({ userId, name }) => ({ value: userId, name })),
          ]}
          onChoose={(value) => {
            const assigneeId = value || null;
            const chosen = members.find(({ userId }) => userId === assigneeId);
            save({ assigneeId }, { assignee: chosen ?? null });
          }}
        />
        <MenuField
          label="Priority"
          value={priority}
          choices={priorities.map((value) => ({
            value,
            name: priorityNames[value],
            mark: value === "urgent" && <UrgentMark />,
          }))}
          onChoose={(priority) => save({ priority }, { priority })}
        />
        <DueDateField
          dueDate={dueDate}
          onSave={(dueDate) => save({ dueDate }, { dueDate })}
        />
      </div>
      <InPlace>
        {dueDate && (
          <p className="text-sm text-muted-foreground">
            Due <DueDate dueDate={dueDate} category={status.category} />
          </p>
        )}
      </InPlace>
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
    // Wide enough for a whole day with the button beside it.
    <div className="flex min-w-56 items-end gap-2">
      <TextField
        label="Due Date"
        name="dueDate"
        type="date"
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
