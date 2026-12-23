"use client";

import { useState } from "react";

import { Form, TextField } from "@/components/form";
import { MarkdownField } from "@/components/markdown-field";
import { Button } from "@/components/ui/button";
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
    <Form
      submitLabel="Add Task"
      onSubmit={async ({ description }) => {
        const problem =
          taskTitleProblem(title) ?? (await create({ title, description }));
        if (problem) return problem;
        setTitle("");
        setHasDescription(false);
      }}
    >
      <TextField
        label="New Task"
        name="title"
        autoComplete="off"
        maxLength={TASK_TITLE_MAX_LENGTH}
        value={title}
        onChange={(event) => setTitle(event.target.value)}
      />
      {hasDescription ? (
        <MarkdownField
          linkName={linkName}
          label="Description"
          name="description"
          maxLength={TASK_DESCRIPTION_MAX_LENGTH}
        />
      ) : (
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="self-start"
          onClick={() => setHasDescription(true)}
        >
          Add a description
        </Button>
      )}
    </Form>
  );
}
