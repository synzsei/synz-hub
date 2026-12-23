import type { Metadata } from "next";

import { RenameWorkspaceForm } from "@/components/workspace/rename-workspace-form";
import { canRenameWorkspace } from "@/lib/workspace-rules";
import { openWorkspace } from "@/server/workspace-page";

type Props = PageProps<"/[workspace]/settings">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { name } = await openWorkspace((await params).workspace);
  return { title: `Settings · ${name}` };
}

export default async function WorkspaceSettingsPage({ params }: Props) {
  const { name, linkName, role } = await openWorkspace(
    (await params).workspace,
  );
  const canRename = canRenameWorkspace(role);

  return (
    <>
      <h1 className="text-2xl font-semibold tracking-tight">
        Workspace settings
      </h1>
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
        The link name is part of every address in this Workspace and can&apos;t
        be changed.
        {!canRename && " Admins and Owners can change the name."}
      </p>
    </>
  );
}
