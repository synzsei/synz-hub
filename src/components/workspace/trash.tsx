"use client";

import { ConfirmButton } from "@/components/confirm-button";
import { Message } from "@/components/form";
import { PageHeading } from "@/components/headings";
import { InPlace } from "@/components/in-place";
import { ProjectDot } from "@/components/project/project-color";
import { NoRows, Row, Rows } from "@/components/rows";
import { Button } from "@/components/ui/button";
import { apiPaths } from "@/lib/api-paths";
import { dayAt, formatDay } from "@/lib/days";
import { can } from "@/lib/permissions";
import { DELETED_USER } from "@/lib/task-rules";
import { TRASH_DAYS } from "@/lib/trash-rules";
import { useInstantChange } from "@/lib/use-change";
import { useLive } from "@/lib/use-live";
import { useToday } from "@/lib/use-today";
import type { TrashItem } from "@/server/data/trash";
import type { OpenWorkspace } from "@/server/data/workspaces";

const idOf = (item: TrashItem) =>
  item.kind === "project" ? item.project.prefix : item.key;
const nameOf = (item: TrashItem) =>
  item.kind === "project" ? item.project.name : item.title;

/** What was deleted in the last 30 days, and ways to bring it back. */
export function Trash({ linkName }: { linkName: string }) {
  const path = apiPaths.trash(linkName);
  const items = useLive<TrashItem[]>(path);
  const { role } = useLive<OpenWorkspace>(apiPaths.workspace(linkName));
  const { change, outcome } = useInstantChange();
  const today = useToday();
  const canDoProjects = can(role, "trash projects");
  const day = (moment: string) =>
    today && formatDay(dayAt(new Date(moment)), today);

  function restore(item: TrashItem) {
    const where = item.kind === "project" ? "projects" : "tasks";
    void change(
      {
        method: "POST",
        path: `${path}/${where}/${idOf(item)}/restore`,
        edits: [
          {
            path,
            apply: (items: TrashItem[]) =>
              items.filter(
                (other) =>
                  other.kind !== item.kind || idOf(other) !== idOf(item),
              ),
          },
        ],
      },
      `${nameOf(item)} is back.`,
    );
  }

  return (
    <>
      <PageHeading
        actions={
          canDoProjects &&
          items.length > 0 && (
            <ConfirmButton
              title="Delete everything in the Trash for good?"
              description={`${items.length === 1 ? "1 item is" : `${items.length} items are`} deleted right away, for everyone. Nothing can bring them back.`}
              confirmLabel="Delete for good"
              onConfirm={() =>
                void change(
                  {
                    method: "DELETE",
                    path,
                    fields: { upTo: items[0].trashedAt },
                    edits: [{ path, apply: () => [] }],
                  },
                  "The Trash is empty.",
                )
              }
            >
              Empty Trash
            </ConfirmButton>
          )
        }
      >
        Trash
      </PageHeading>
      <p className="text-muted-foreground">
        Deleted Projects and Tasks stay here for {TRASH_DAYS} days. Then
        they&apos;re gone for good.
      </p>
      <InPlace>{outcome && <Message {...outcome} />}</InPlace>
      {items.length === 0 && <NoRows>Nothing in the Trash.</NoRows>}
      <Rows aria-label="Trash">
        {items.map((item) => (
          <Row
            key={`${item.kind} ${idOf(item)}`}
            className="flex flex-wrap items-center gap-3"
          >
            <div className="min-w-0 flex-1">
              <p className="flex items-baseline gap-2">
                <ProjectDot color={item.project.color} />
                <span className="shrink-0 text-sm text-muted-foreground">
                  {item.kind === "project" ? "Project" : item.key}
                </span>
                <span className="min-w-0 font-medium break-words">
                  {nameOf(item)}
                </span>
              </p>
              <p className="text-sm text-muted-foreground">
                {item.kind === "project" &&
                  `With ${item.taskCount} ${item.taskCount === 1 ? "Task" : "Tasks"}. `}
                Deleted by {item.by?.name ?? DELETED_USER} on{" "}
                {day(item.trashedAt)}. Gone for good on {day(item.goneAt)}.
                {item.kind === "task" &&
                  item.blockedBy &&
                  ` To restore it, first restore ${item.project.name}, which is ${item.blockedBy === "trash" ? "in the Trash too" : "archived"}.`}
              </p>
            </div>
            {(item.kind === "project" ? canDoProjects : !item.blockedBy) && (
              <Button variant="outline" size="sm" onClick={() => restore(item)}>
                Restore<span className="sr-only"> {nameOf(item)}</span>
              </Button>
            )}
          </Row>
        ))}
      </Rows>
    </>
  );
}
