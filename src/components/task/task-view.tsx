"use client";

import Link from "next/link";
import { useState } from "react";

import { Form, Message, SelectField, TextField } from "@/components/form";
import { Markdown } from "@/components/markdown";
import { MarkdownField } from "@/components/markdown-field";
import { ProjectDot } from "@/components/project/project-color";
import { Button } from "@/components/ui/button";
import { apiPaths } from "@/lib/api-paths";
import {
  TASK_DESCRIPTION_MAX_LENGTH,
  TASK_TITLE_MAX_LENGTH,
  taskTitleProblem,
} from "@/lib/task-rules";
import { useAction, useChange } from "@/lib/use-change";
import { useLive } from "@/lib/use-live";
import type { Task } from "@/server/data/tasks";

type Props = { linkName: string; taskKey: string };

/** A Task's own page. Each field is edited and saved by itself. */
export function TaskView({ linkName, taskKey }: Props) {
  const task = useLive<Task>(apiPaths.task(linkName, taskKey));

  return (
    <>
      <p className="flex items-center gap-2 text-sm text-muted-foreground">
        <ProjectDot color={task.project.color} />
        <Link
          className="min-w-0 truncate underline"
          href={`/${linkName}/projects/${task.project.prefix}`}
        >
          {task.project.name}
        </Link>
        <span>{task.key}</span>
      </p>
      <Title linkName={linkName} taskKey={taskKey} title={task.title} />
      <StatusChoice linkName={linkName} taskKey={taskKey} task={task} />
      <Description
        linkName={linkName}
        taskKey={taskKey}
        description={task.description}
      />
    </>
  );
}

function Title({ linkName, taskKey, title }: Props & { title: string }) {
  const edit = useChange("PATCH", apiPaths.task(linkName, taskKey));
  const [isEditing, setIsEditing] = useState(false);

  if (!isEditing) {
    return (
      <div className="flex items-start gap-3">
        <h1 className="min-w-0 flex-1 text-2xl font-semibold tracking-tight break-words">
          {title}
        </h1>
        <Button variant="outline" size="sm" onClick={() => setIsEditing(true)}>
          Edit title
        </Button>
      </div>
    );
  }
  return (
    <Form
      submitLabel="Save title"
      onCancel={() => setIsEditing(false)}
      onSubmit={async (values) => {
        const problem =
          taskTitleProblem(values.title) ??
          (await edit({ title: values.title }));
        if (problem) return problem;
        setIsEditing(false);
      }}
    >
      <TextField
        label="Title"
        name="title"
        autoComplete="off"
        autoFocus
        maxLength={TASK_TITLE_MAX_LENGTH}
        defaultValue={title}
      />
    </Form>
  );
}

function StatusChoice({
  linkName,
  taskKey,
  task: { status, statuses },
}: Props & { task: Task }) {
  const { run, pending, outcome } = useAction();

  return (
    <div className="flex max-w-60 flex-col gap-2" aria-busy={pending}>
      {outcome?.kind === "error" && (
        <Message kind="error">{outcome.text}</Message>
      )}
      <SelectField
        label="Status"
        name="status"
        value={status.id}
        onChange={(event) =>
          run(
            {
              method: "PATCH",
              path: apiPaths.task(linkName, taskKey),
              fields: { statusId: event.target.value },
            },
            "The Status is saved.",
          )
        }
      >
        {statuses.map(({ id, name }) => (
          <option key={id} value={id}>
            {name}
          </option>
        ))}
      </SelectField>
    </div>
  );
}

function Description({
  linkName,
  taskKey,
  description,
}: Props & { description: string }) {
  const edit = useChange("PATCH", apiPaths.task(linkName, taskKey));
  const [isEditing, setIsEditing] = useState(false);

  if (isEditing) {
    return (
      <Form
        submitLabel="Save description"
        onCancel={() => setIsEditing(false)}
        onSubmit={async (values) => {
          const problem = await edit({ description: values.description });
          if (problem) return problem;
          setIsEditing(false);
        }}
      >
        <MarkdownField
          label="Description"
          name="description"
          maxLength={TASK_DESCRIPTION_MAX_LENGTH}
          defaultValue={description}
        />
      </Form>
    );
  }
  return (
    <section aria-label="Description" className="flex flex-col gap-3">
      {description.trim() ? (
        <Markdown>{description}</Markdown>
      ) : (
        <p className="text-muted-foreground">No description.</p>
      )}
      <Button
        variant="outline"
        size="sm"
        className="self-start"
        onClick={() => setIsEditing(true)}
      >
        Edit description
      </Button>
    </section>
  );
}
