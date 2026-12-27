import type { Metadata } from "next";

import { PageHeading } from "@/components/headings";
import { LiveData } from "@/components/live-data";
import { Page } from "@/components/page";
import { WorkspaceSettings } from "@/components/workspace/workspace-settings";
import { apiPaths } from "@/lib/api-paths";
import { openWorkspace } from "@/server/workspace-page";

type Props = PageProps<"/[workspace]/settings">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { name } = await openWorkspace((await params).workspace);
  return { title: `Settings · ${name}` };
}

export default async function WorkspaceSettingsPage({ params }: Props) {
  const workspace = await openWorkspace((await params).workspace);
  const { linkName } = workspace;

  return (
    <Page>
      <PageHeading>Workspace settings</PageHeading>
      <LiveData data={{ [apiPaths.workspace(linkName)]: workspace }}>
        <WorkspaceSettings linkName={linkName} />
      </LiveData>
    </Page>
  );
}
