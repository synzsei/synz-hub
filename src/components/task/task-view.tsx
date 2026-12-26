"use client";

import { useRef } from "react";

import { Form, TextField } from "@/components/form";
import { InPlace } from "@/components/in-place";
import { Markdown } from "@/components/markdown";
import { MarkdownField } from "@/components/markdown-field";
import { ArchiveNotice } from "@/components/project/archive-notice";
import { ProjectDot } from "@/components/project/project-color";
import { ReadOnly, useIsReadOnly } from "@/components/read-only";
import { useWayBack } from "@/components/task/growing-task";
import { MoveTaskForm } from "@/components/task/move-task-form";
import { TaskFields } from "@/components/task/task-fields";
import { TaskTimeline } from "@/components/task/task-timeline";
import { TrashTaskButton } from "@/components/task/trash-task-button";
import { Button } from "@/components/ui/button";
import { PageCard } from "@/components/section-card";
import { TextLink } from "@/components/text-link";
import { apiPaths } from "@/lib/api-paths";
import { dayAt } from "@/lib/days";
import { returnFrom } from "@/lib/opened-task";
import { staysInPlace } from "@/lib/task-filters";
import {
  TASK_DESCRIPTION_MAX_LENGTH,
  TASK_TITLE_MAX_LENGTH,
  taskTitleProblem,
} from "@/lib/task-rules";
import { taskEdits } from "@/lib/task-edits";
import { useChange } from "@/lib/use-change";
import { useInPlaceForm } from "@/lib/use-in-place-form";
import { useLive } from "@/lib/use-live";
import { useKnownMembers } from "@/lib/use-members";
import type { Person } from "@/server/data/membership";
import type { Task } from "@/server/data/tasks";

type Props = { linkName: string; taskKey: string; viewer: Person };

/** A Task's own page. Each field is edited and saved by itself. */
export function TaskView({ linkName, taskKey, viewer }: Props) {
  const task = {
    ...useLive<Task>(apiPaths.task(linkName, taskKey)),
    openAs: taskKey,
  };

  const { isArchived } = task.project;
  const projectLink = useRef<HTMLAnchorElement>(null);
  const wayBack = useWayBack(`/${linkName}/projects/${task.project.prefix}`);

  return (
    <ReadOnly isReadOnly={isArchived}>
      <div className="pt-4">
        <PageCard>
          <p className="flex max-w-none items-center gap-2 text-sm text-muted-foreground">
            <ProjectDot color={task.project.color} />
            <TextLink
              className="min-w-0 truncate"
              href={wayBack}
              ref={projectLink}
              onNavigate={() =>
                returnFrom(projectLink.current!, (shown, params) =>
                  staysInPlace(
                    shown,
                    task,
                    params,
                    dayAt(new Date()),
                    isArchived,
                  ),
                )
              }
            >
              {task.project.name}
            </TextLink>
            <span>{task.key}</span>
          </p>
          {isArchived && (
            <ArchiveNotice
              linkName={linkName}
              prefix={task.project.prefix}
              taskKey={taskKey}
            />
          )}
          <Title linkName={linkName} task={task} />
          <TaskFields linkName={linkName} task={task} />
          <Description linkName={linkName} task={task} />
          {!isArchived && (
            <>
              <MoveTaskForm
                linkName={linkName}
                taskKey={taskKey}
                prefix={task.project.prefix}
              />
              <TrashTaskButton
                linkName={linkName}
                taskKey={taskKey}
                prefix={task.project.prefix}
                wayBack={wayBack}
              />
            </>
          )}
          <TaskTimeline linkName={linkName} taskKey={taskKey} viewer={viewer} />
        </PageCard>
      </div>
    </ReadOnly>
  );
}

type EditProps = { linkName: string; task: Task };

function Title({ linkName, task }: EditProps) {
  const isReadOnly = useIsReadOnly();
  const change = useChange("PATCH", apiPaths.task(linkName, task.key));
  const { isOpen, isSaving, open, close, save } = useInPlaceForm();

  return (
    <InPlace
      isOpen={isOpen}
      isKept={isSaving}
      closed={
        <div className="flex items-start gap-3">
          <h1 data-title className="min-w-0 flex-1 text-2xl font-semibold">
            {task.title}
          </h1>
          {!isReadOnly && (
            <Button variant="outline" size="sm" onClick={open}>
              Edit title
            </Button>
          )}
        </div>
      }
    >
      <Form
        submitLabel="Save title"
        onCancel={close}
        onSubmit={async ({ title }) =>
          taskTitleProblem(title) ??
          save(
            change(
              { title },
              taskEdits(linkName, task, { title: title.trim() }),
            ),
          )
        }
      >
        <TextField
          label="Title"
          name="title"
          autoComplete="off"
          autoFocus
          maxLength={TASK_TITLE_MAX_LENGTH}
          defaultValue={task.title}
        />
      </Form>
    </InPlace>
  );
}

function Description({ linkName, task }: EditProps) {
  const isReadOnly = useIsReadOnly();
  const knownMembers = useKnownMembers(linkName);
  const change = useChange("PATCH", apiPaths.task(linkName, task.key));
  const { isOpen, isSaving, open, close, save } = useInPlaceForm();

  return (
    <InPlace
      isOpen={isOpen}
      isKept={isSaving}
      closed={
        <section aria-label="Description" className="flex flex-col gap-3">
          {task.description.trim() ? (
            <Markdown people={task.mentions}>{task.description}</Markdown>
          ) : (
            <p className="text-muted-foreground">No description.</p>
          )}
          {!isReadOnly && (
            <Button
              variant="outline"
              size="sm"
              className="self-start"
              onClick={open}
            >
              Edit description
            </Button>
          )}
        </section>
      }
    >
      <Form
        submitLabel="Save description"
        onCancel={close}
        onSubmit={({ description }) =>
          save(
            change(
              { description },
              taskEdits(linkName, task, {
                description,
                mentions: [...task.mentions, ...knownMembers()],
              }),
            ),
          )
        }
      >
        <MarkdownField
          linkName={linkName}
          mentions={task.mentions}
          label="Description"
          name="description"
          autoFocus
          maxLength={TASK_DESCRIPTION_MAX_LENGTH}
          defaultValue={task.description}
        />
      </Form>
    </InPlace>
  );
}
