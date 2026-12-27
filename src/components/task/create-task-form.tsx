"use client";

import { useState } from "react";

import { Form } from "@/components/form";
import { MakeRoom } from "@/components/in-place";
import { MarkdownField } from "@/components/markdown-field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { apiPaths } from "@/lib/api-paths";
import {
  TASK_DESCRIPTION_MAX_LENGTH,
  TASK_TITLE_MAX_LENGTH,
  taskTitleProblem,
} from "@/lib/task-rules";
import { useChange } from "@/lib/use-change";

/** Adds one Task after another. The description is there for those who want it. */
export function CreateTaskForm({
  linkName,
  prefix,
}: {
  linkName: string;
  prefix: string;
}) {
  const create = useChange("POST", apiPaths.tasks(linkName, prefix));
  const [title, setTitle] = useState("");
  const [hasDescription, setHasDescription] = useState(false);

  return (
    <MakeRoom of={hasDescription}>
      <Form
        isRow
        submitLabel="Add Task"
        onSubmit={async ({ description }) => {
          const problem =
            taskTitleProblem(title) ?? (await create({ title, description }));
          if (problem) return problem;
          setTitle("");
          setHasDescription(false);
        }}
      >
        <Input
          name="title"
          aria-label="New Task"
          placeholder="New Task"
          autoComplete="off"
          required
          maxLength={TASK_TITLE_MAX_LENGTH}
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          className="w-auto grow basis-60"
        />
        {hasDescription ? (
          <div className="basis-full">
            <MarkdownField
              linkName={linkName}
              label="Description"
              name="description"
              autoFocus
              maxLength={TASK_DESCRIPTION_MAX_LENGTH}
            />
          </div>
        ) : (
          <Button
            type="button"
            variant="outline"
            onClick={() => setHasDescription(true)}
          >
            Add a description
          </Button>
        )}
      </Form>
    </MakeRoom>
  );
}
