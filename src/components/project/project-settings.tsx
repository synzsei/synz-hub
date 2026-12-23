"use client";

import { Message } from "@/components/form";
import { ArchiveNotice } from "@/components/project/archive-notice";
import { EditProjectForm } from "@/components/project/edit-project-form";
import { BackToProject } from "@/components/project/project-heading";
import { StatusEditor } from "@/components/project/status-editor";
import { Button } from "@/components/ui/button";
import { useArchive } from "@/lib/use-archive";
import { useProject } from "@/lib/use-project";

type Props = { linkName: string; prefix: string };

export function ProjectSettings({ linkName, prefix }: Props) {
  const { isArchived } = useProject(linkName, prefix);

  return (
    <>
      <h1 className="text-2xl font-semibold tracking-tight">
        Project settings
      </h1>
      {isArchived ? (
        <ArchiveNotice linkName={linkName} prefix={prefix} />
      ) : (
        <>
          <EditProjectForm linkName={linkName} prefix={prefix} />
          <p className="text-sm text-muted-foreground">
            The prefix is {prefix}. Every Task Key starts with it, so it
            can&apos;t be changed.
          </p>
          <h2 className="text-lg font-semibold tracking-tight">Statuses</h2>
          <p className="text-muted-foreground">
            The steps that a Task goes through here, in order. A category says
            what a Status means, for example to work out Progress.
          </p>
          <StatusEditor linkName={linkName} prefix={prefix} />
          <ArchiveSection linkName={linkName} prefix={prefix} />
        </>
      )}
      <BackToProject linkName={linkName} prefix={prefix} />
    </>
  );
}

function ArchiveSection({ linkName, prefix }: Props) {
  const { setArchived, outcome } = useArchive(linkName, prefix);

  return (
    <>
      <h2 className="text-lg font-semibold tracking-tight">
        Archive this Project
      </h2>
      <p className="text-muted-foreground">
        It becomes read-only and leaves the sidebar and My Tasks. Search still
        finds it, and any Member can restore it.
      </p>
      {outcome && <Message {...outcome} />}
      <Button
        variant="outline"
        className="self-start"
        onClick={() => setArchived(true)}
      >
        Archive Project
      </Button>
    </>
  );
}
