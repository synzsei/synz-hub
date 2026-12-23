"use client";

import { Message } from "@/components/form";
import { Button } from "@/components/ui/button";
import { useArchive } from "@/lib/use-archive";

/** Says that a Project is Archived, with a button to restore it. */
export function ArchiveNotice({
  linkName,
  prefix,
  taskKey,
}: {
  linkName: string;
  prefix: string;
  /** The Task whose page this is on, if it is. */
  taskKey?: string;
}) {
  const { setArchived, outcome } = useArchive(linkName, prefix);

  return (
    <>
      {outcome && <Message {...outcome} />}
      <div className="flex flex-wrap items-center gap-3 rounded-lg border bg-muted/50 px-3 py-2 text-sm">
        <p className="min-w-0 flex-1">
          This Project is archived. Nothing in it can change until someone
          restores it.
        </p>
        <Button
          variant="outline"
          size="sm"
          onClick={() => setArchived(false, taskKey)}
        >
          Restore Project
        </Button>
      </div>
    </>
  );
}
