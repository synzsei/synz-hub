"use client";

import { SectionCard } from "@/components/section-card";
import { DeleteWorkspaceForm } from "@/components/workspace/delete-workspace-form";
import { RenameWorkspaceForm } from "@/components/workspace/rename-workspace-form";
import { apiPaths } from "@/lib/api-paths";
import { can } from "@/lib/permissions";
import { useLive } from "@/lib/use-live";
import type { OpenWorkspace } from "@/server/data/workspaces";

/** A Workspace's settings, as far as the viewer's Role can change them. */
export function WorkspaceSettings({ linkName }: { linkName: string }) {
  const { name, role } = useLive<OpenWorkspace>(apiPaths.workspace(linkName));
  const canRename = can(role, "rename workspace");

  return (
    <>
      <SectionCard title="Name and address">
        {canRename && <RenameWorkspaceForm name={name} linkName={linkName} />}
        <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-2">
          {!canRename && (
            <>
              <dt className="text-muted-foreground">Name</dt>
              <dd className="min-w-0 break-words">{name}</dd>
            </>
          )}
          <dt className="text-muted-foreground">Link name</dt>
          <dd className="min-w-0 break-words">{linkName}</dd>
        </dl>
        <p className="text-sm text-muted-foreground">
          The link name is part of every address in this Workspace and
          can&apos;t be changed.
          {!canRename && " Admins and Owners can change the name."}
        </p>
      </SectionCard>
      {can(role, "delete workspace") && (
        <SectionCard title="Delete this Workspace">
          <p className="text-muted-foreground">
            This is permanent. Everything in the Workspace is deleted for every
            Member right away. It skips the Trash, so nothing can be restored.
          </p>
          <DeleteWorkspaceForm name={name} linkName={linkName} />
        </SectionCard>
      )}
    </>
  );
}
