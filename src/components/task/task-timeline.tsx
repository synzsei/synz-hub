"use client";

import { useState } from "react";

import { SectionHeading } from "@/components/headings";
import { ConfirmButton } from "@/components/confirm-button";
import { Form, Message } from "@/components/form";
import { InPlace } from "@/components/in-place";
import { Markdown } from "@/components/markdown";
import { MarkdownField } from "@/components/markdown-field";
import { Moment } from "@/components/moment";
import { useIsReadOnly } from "@/components/read-only";
import { Button } from "@/components/ui/button";
import { describeActivity } from "@/lib/activity";
import { apiPaths } from "@/lib/api-paths";
import { COMMENT_MAX_LENGTH, commentProblem } from "@/lib/comment-rules";
import { can } from "@/lib/permissions";
import { DELETED_USER } from "@/lib/task-rules";
import { useChange, useInstantChange } from "@/lib/use-change";
import { useInPlaceForm } from "@/lib/use-in-place-form";
import { useLive } from "@/lib/use-live";
import { useKnownMembers } from "@/lib/use-members";
import { useToday } from "@/lib/use-today";
import type { Person } from "@/server/data/membership";
import type { Comment, TimelineItem } from "@/server/data/timeline";
import type { OpenWorkspace } from "@/server/data/workspaces";

type Props = {
  linkName: string;
  taskKey: string;
  /** The User who's looking at it. */
  viewer: Person;
};

const nameOf = (person: Person | null) => person?.name ?? DELETED_USER;

/** A Task's Comments and Activity Entries, with a form to add a Comment. */
export function TaskTimeline({ linkName, taskKey, viewer }: Props) {
  const path = apiPaths.timeline(linkName, taskKey);
  const items = useLive<TimelineItem[]>(path);
  const { role } = useLive<OpenWorkspace>(apiPaths.workspace(linkName));
  const { change, outcome } = useInstantChange();
  const today = useToday();
  const isReadOnly = useIsReadOnly();

  function remove(comment: Comment) {
    void change({
      method: "DELETE",
      path: `${apiPaths.comments(linkName, taskKey)}/${comment.id}`,
      edits: [
        {
          path,
          apply: (items: TimelineItem[]) =>
            items.filter(({ id }) => id !== comment.id),
        },
      ],
    });
  }

  return (
    <section
      aria-label="Timeline"
      className="flex flex-col gap-4 border-t pt-4"
    >
      <SectionHeading>Timeline</SectionHeading>
      <InPlace>{outcome && <Message {...outcome} />}</InPlace>
      <ol className="flex flex-col gap-3">
        {items.map((item) => {
          if (item.kind === "comment") {
            const isOwn = item.by?.userId === viewer.userId;
            return (
              <CommentItem
                key={item.id}
                linkName={linkName}
                taskKey={taskKey}
                comment={item}
                canEdit={isOwn && !isReadOnly}
                canDelete={
                  !isReadOnly && (isOwn || can(role, "delete others' comments"))
                }
                onDelete={() => remove(item)}
              />
            );
          }
          return (
            <li key={item.id} className="text-sm">
              <span className="font-medium">{nameOf(item.by)}</span>{" "}
              {describeActivity(item, today)} <Moment at={item.at} />
            </li>
          );
        })}
      </ol>
      {!isReadOnly && (
        <AddComment linkName={linkName} taskKey={taskKey} viewer={viewer} />
      )}
    </section>
  );
}

/** A Comment that isn't saved yet, so it has no id to edit or delete it by. */
const UNSAVED = "unsaved";

function CommentItem({
  linkName,
  taskKey,
  comment,
  canEdit,
  canDelete,
  onDelete,
}: Omit<Props, "viewer"> & {
  comment: Comment;
  canEdit: boolean;
  canDelete: boolean;
  onDelete: () => void;
}) {
  const { id, by, at, text, mentions, isEdited } = comment;
  const knownMembers = useKnownMembers(linkName);
  const change = useChange(
    "PATCH",
    `${apiPaths.comments(linkName, taskKey)}/${id}`,
  );
  const { isOpen, isSaving, open, close, save } = useInPlaceForm();
  const isSaved = id !== UNSAVED;

  return (
    <li
      id={`comment-${id}`}
      className="flex scroll-mt-4 flex-col gap-2 rounded-lg border border-transparent bg-muted p-3 target:border-primary"
    >
      <p className="flex flex-wrap items-baseline gap-x-2 text-sm">
        <span className="font-medium break-words">{nameOf(by)}</span>
        <Moment at={at} />
        {isEdited && <span className="text-muted-foreground">edited</span>}
      </p>
      <InPlace
        isOpen={isOpen}
        isKept={isSaving}
        closed={
          <div className="flex flex-col gap-2">
            <Markdown people={mentions}>{text}</Markdown>
            {isSaved && (canEdit || canDelete) && (
              <div className="flex gap-2">
                {canEdit && (
                  <Button variant="outline" size="sm" onClick={open}>
                    Edit<span className="sr-only"> this Comment</span>
                  </Button>
                )}
                {canDelete && (
                  <ConfirmButton
                    title="Delete this Comment?"
                    description="It disappears for everyone, and can't be restored."
                    confirmLabel="Delete Comment"
                    onConfirm={onDelete}
                  >
                    Delete<span className="sr-only"> this Comment</span>
                  </ConfirmButton>
                )}
              </div>
            )}
          </div>
        }
      >
        <Form
          submitLabel="Save Comment"
          onCancel={close}
          onSubmit={async ({ text }) =>
            commentProblem(text) ??
            save(
              change({ text }, [
                {
                  path: apiPaths.timeline(linkName, taskKey),
                  apply: (items: TimelineItem[]) =>
                    items.map((item) =>
                      item.id === id
                        ? {
                            ...item,
                            text,
                            mentions: [...mentions, ...knownMembers()],
                            isEdited: true,
                          }
                        : item,
                    ),
                },
              ]),
            )
          }
        >
          <MarkdownField
            linkName={linkName}
            mentions={mentions}
            label="Edit Comment"
            name="text"
            maxLength={COMMENT_MAX_LENGTH}
            autoFocus
            defaultValue={text}
          />
        </Form>
      </InPlace>
    </li>
  );
}

function AddComment({ linkName, taskKey, viewer }: Props) {
  const add = useChange("POST", apiPaths.comments(linkName, taskKey));
  const knownMembers = useKnownMembers(linkName);
  const [formKey, setFormKey] = useState(0);

  return (
    <Form
      submitLabel="Comment"
      onSubmit={async ({ text }) => {
        const comment: Comment = {
          kind: "comment",
          id: UNSAVED,
          text,
          mentions: knownMembers(),
          by: viewer,
          at: new Date().toISOString(),
          isEdited: false,
        };
        const problem =
          commentProblem(text) ??
          (await add({ text }, [
            {
              path: apiPaths.timeline(linkName, taskKey),
              apply: (items: TimelineItem[]) => [...items, comment],
            },
          ]));
        if (problem) return problem;
        setFormKey((key) => key + 1);
      }}
    >
      <MarkdownField
        key={formKey}
        linkName={linkName}
        label="New Comment"
        name="text"
        maxLength={COMMENT_MAX_LENGTH}
      />
    </Form>
  );
}
