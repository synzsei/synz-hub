"use client";

import { useRouter } from "next/navigation";

import { PageHeading } from "@/components/headings";
import { ConfirmButton } from "@/components/confirm-button";
import { Message } from "@/components/form";
import { InPlace } from "@/components/in-place";
import { ArchiveNotice } from "@/components/project/archive-notice";
import { EditProjectForm } from "@/components/project/edit-project-form";
import { BackToProject } from "@/components/project/project-heading";
import { StatusEditor } from "@/components/project/status-editor";
import { SectionCard } from "@/components/section-card";
import { Button } from "@/components/ui/button";
import { apiPaths } from "@/lib/api-paths";
import { can } from "@/lib/permissions";
import { TRASH_DAYS } from "@/lib/trash-rules";
import { useArchive } from "@/lib/use-archive";
import { useInstantChange } from "@/lib/use-change";
import { useLive } from "@/lib/use-live";
import { useProject } from "@/lib/use-project";
import type { OpenWorkspace } from "@/server/data/workspaces";

type Props = { linkName: string; prefix: string };

export function ProjectSettings({ linkName, prefix }: Props) {
  const { isArchived } = useProject(linkName, prefix);
  const { role } = useLive<OpenWorkspace>(apiPaths.workspace(linkName));

  return (
    <>
      <PageHeading>Project settings</PageHeading>
      {isArchived ? (
        <ArchiveNotice linkName={linkName} prefix={prefix} />
      ) : (
        <>
          <SectionCard title="Name and color">
            <EditProjectForm linkName={linkName} prefix={prefix} />
            <p className="text-sm text-muted-foreground">
              The prefix is {prefix}. Every Task Key starts with it, so it
              can&apos;t be changed.
            </p>
          </SectionCard>
          <SectionCard title="Statuses">
            <p className="text-muted-foreground">
              The steps that a Task goes through here, in order. A category says
              what a Status means, for example to work out Progress.
            </p>
            <StatusEditor linkName={linkName} prefix={prefix} />
          </SectionCard>
          <ArchiveSection linkName={linkName} prefix={prefix} />
        </>
      )}
      {can(role, "trash projects") && (
        <TrashSection linkName={linkName} prefix={prefix} />
      )}
      <BackToProject linkName={linkName} prefix={prefix} />
    </>
  );
}

function ArchiveSection({ linkName, prefix }: Props) {
  const { setArchived, outcome } = useArchive(linkName, prefix);

  return (
    <SectionCard title="Archive this Project">
      <p className="text-muted-foreground">
        It becomes read-only and leaves the sidebar and My Tasks. Search still
        finds it, and any Member can restore it.
      </p>
      <InPlace>{outcome && <Message {...outcome} />}</InPlace>
      <Button
        variant="outline"
        className="self-start"
        onClick={() => setArchived(true)}
      >
        Archive Project
      </Button>
    </SectionCard>
  );
}

function TrashSection({ linkName, prefix }: Props) {
  const router = useRouter();
  const { name } = useProject(linkName, prefix);
  const { change, outcome } = useInstantChange();

  return (
    <SectionCard title="Delete this Project">
      <p className="text-muted-foreground">
        It goes to the Trash with all its Tasks. Admins and Owners can restore
        it for {TRASH_DAYS} days. After that it&apos;s gone for good.
      </p>
      <InPlace>{outcome && <Message {...outcome} />}</InPlace>
      <div>
        <ConfirmButton
          title={`Move ${name} to the Trash?`}
          description="It disappears for everyone in this Workspace, with all its Tasks, until someone restores it."
          confirmLabel="Move to Trash"
          onConfirm={() =>
            void change({
              method: "DELETE",
              path: apiPaths.project(linkName, prefix),
              leave: () => router.replace(`/${linkName}`),
            })
          }
        >
          Move Project to Trash
        </ConfirmButton>
      </div>
    </SectionCard>
  );
}
