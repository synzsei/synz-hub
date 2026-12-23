import type { Metadata } from "next";
import { cookies, headers } from "next/headers";

import { LiveData } from "@/components/live-data";
import { ProjectHeading } from "@/components/project/project-heading";
import { CreateTaskForm } from "@/components/task/create-task-form";
import { ProjectTasks } from "@/components/task/project-tasks";
import { PROJECT_VIEW_COOKIE, projectView } from "@/lib/project-view";
import { apiPaths } from "@/lib/api-paths";
import { requireUser } from "@/server/auth/session";
import { listTasks } from "@/server/data/tasks";
import { openProject, projectsOf } from "@/server/workspace-page";

type Props = PageProps<"/[workspace]/projects/[prefix]">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { workspace, prefix } = await params;
  return { title: (await openProject(workspace, prefix)).name };
}

export default async function ProjectPage({ params }: Props) {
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
      <ProjectHeading linkName={workspace} prefix={prefix} />
      <CreateTaskForm linkName={workspace} prefix={prefix} />
      <ProjectTasks
        linkName={workspace}
        prefix={prefix}
        initialView={projectView(
          (await cookies()).get(PROJECT_VIEW_COOKIE)?.value,
          (await headers()).get("user-agent"),
        )}
      />
    </LiveData>
  );
}
