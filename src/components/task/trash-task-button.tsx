"use client";

import { useRouter } from "next/navigation";

import { Message } from "@/components/form";
import { InPlace } from "@/components/in-place";
import { Button } from "@/components/ui/button";
import { apiPaths } from "@/lib/api-paths";
import { TRASH_DAYS } from "@/lib/trash-rules";
import { useInstantChange } from "@/lib/use-change";
import type { TaskList } from "@/server/data/tasks";

/** Moves a Task to the Trash from its own page, and leads to its Project. */
export function TrashTaskButton({
  linkName,
  taskKey,
  prefix,
  wayBack,
}: {
  linkName: string;
  taskKey: string;
  prefix: string;
  /** Its Project, as it was left. */
  wayBack: string;
}) {
  const router = useRouter();
  const { change, outcome } = useInstantChange();

  function trash() {
    void change({
      method: "DELETE",
      path: apiPaths.task(linkName, taskKey),
      edits: [
        {
          path: apiPaths.tasks(linkName, prefix),
          apply: (list: TaskList) => ({
            ...list,
            tasks: list.tasks.filter(({ key }) => key !== taskKey),
          }),
        },
      ],
      leave: () => router.replace(wayBack),
    });
  }

  return (
    <>
      <InPlace>{outcome && <Message {...outcome} />}</InPlace>
      <div className="flex flex-wrap items-center gap-3">
        <Button variant="outline" size="sm" onClick={trash}>
          Move to Trash
        </Button>
        <span className="text-sm text-muted-foreground">
          Anyone can restore it for {TRASH_DAYS} days.
        </span>
      </div>
    </>
  );
}
