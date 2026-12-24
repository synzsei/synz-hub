import type { Metadata } from "next";
import { cookies, headers } from "next/headers";
import Link from "next/link";

import { LiveData } from "@/components/live-data";
import { ProjectDot } from "@/components/project/project-color";
import { CreateTaskForm } from "@/components/task/create-task-form";
import { ProjectTasks } from "@/components/task/project-tasks";
import { PROJECT_VIEW_COOKIE, projectView } from "@/lib/project-view";
import { apiPaths } from "@/lib/api-paths";
import { requireUser } from "@/server/auth/session";
import { listTasks } from "@/server/data/tasks";
import { openProject } from "@/server/workspace-page";

type Props = PageProps<"/[workspace]/projects/[prefix]">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { workspace, prefix } = await params;
  return { title: (await openProject(workspace, prefix)).name };
}

export default async function ProjectPage({ params }: Props) {
  const { workspace, prefix } = await params;
  const { name, description, color } = await openProject(workspace, prefix);

  return (
    <>
      <div className="flex items-start gap-3">
        <h1 className="flex min-w-0 flex-1 items-baseline gap-2 text-2xl font-semibold tracking-tight">
          <ProjectDot color={color} className="size-3" />
          <span className="min-w-0 break-words">{name}</span>
        </h1>
        <Link
          className="text-sm underline"
          href={`/${workspace}/projects/${prefix}/settings`}
        >
          Project settings
        </Link>
      </div>
      {description && (
        <p className="break-words whitespace-pre-line text-muted-foreground">
          {description}
        </p>
      )}
      <CreateTaskForm linkName={workspace} prefix={prefix} />
      <LiveData
        data={{
          [apiPaths.tasks(workspace, prefix)]: await listTasks(
            await requireUser(),
            workspace,
            prefix,
          ),
        }}
      >
        <ProjectTasks
          linkName={workspace}
          prefix={prefix}
          initialView={projectView(
            (await cookies()).get(PROJECT_VIEW_COOKIE)?.value,
            (await headers()).get("user-agent"),
          )}
        />
      </LiveData>
    </>
  );
}
