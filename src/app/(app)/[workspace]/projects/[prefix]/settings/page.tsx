import type { Metadata } from "next";

import { LiveData } from "@/components/live-data";
import { Page } from "@/components/page";
import { ProjectSettings } from "@/components/project/project-settings";
import { apiPaths } from "@/lib/api-paths";
import { requireUser } from "@/server/auth/session";
import { listTasks } from "@/server/data/tasks";
import {
  openProject,
  openWorkspace,
  projectsOf,
} from "@/server/workspace-page";

type Props = PageProps<"/[workspace]/projects/[prefix]/settings">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { workspace, prefix } = await params;
  return { title: `Settings · ${(await openProject(workspace, prefix)).name}` };
}

export default async function ProjectSettingsPage({ params }: Props) {
  const { workspace, prefix } = await params;
  await openProject(workspace, prefix);

  return (
    <Page>
      <LiveData
        data={{
          [apiPaths.workspace(workspace)]: await openWorkspace(workspace),
          [apiPaths.projects(workspace)]: await projectsOf(workspace),
          [apiPaths.tasks(workspace, prefix)]: await listTasks(
            await requireUser(),
            workspace,
            prefix,
          ),
        }}
      >
        <ProjectSettings linkName={workspace} prefix={prefix} />
      </LiveData>
    </Page>
  );
}
