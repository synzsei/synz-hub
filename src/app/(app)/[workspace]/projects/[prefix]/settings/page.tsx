import type { Metadata } from "next";

import { LiveData } from "@/components/live-data";
import { EditProjectForm } from "@/components/project/edit-project-form";
import { BackToProject } from "@/components/project/project-heading";
import { StatusEditor } from "@/components/project/status-editor";
import { apiPaths } from "@/lib/api-paths";
import { requireUser } from "@/server/auth/session";
import { listTasks } from "@/server/data/tasks";
import { openProject, projectsOf } from "@/server/workspace-page";

type Props = PageProps<"/[workspace]/projects/[prefix]/settings">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { workspace, prefix } = await params;
  return { title: `Settings · ${(await openProject(workspace, prefix)).name}` };
}

export default async function ProjectSettingsPage({ params }: Props) {
  const { workspace, prefix } = await params;
  await openProject(workspace, prefix);

  return (
    <LiveData
      data={{
        [apiPaths.projects(workspace)]: await projectsOf(workspace),
        [apiPaths.tasks(workspace, prefix)]: await listTasks(
          await requireUser(),
          workspace,
          prefix,
        ),
      }}
    >
      <h1 className="text-2xl font-semibold tracking-tight">
        Project settings
      </h1>
      <EditProjectForm linkName={workspace} prefix={prefix} />
      <p className="text-sm text-muted-foreground">
        The prefix is {prefix}. Every Task Key starts with it, so it can&apos;t
        be changed.
      </p>
      <h2 className="text-lg font-semibold tracking-tight">Statuses</h2>
      <p className="text-muted-foreground">
        The steps that a Task goes through here, in order. A category says what
        a Status means, for example to work out Progress.
      </p>
      <StatusEditor linkName={workspace} prefix={prefix} />
      <BackToProject linkName={workspace} prefix={prefix} />
    </LiveData>
  );
}
