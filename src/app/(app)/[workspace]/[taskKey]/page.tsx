import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { LiveData } from "@/components/live-data";
import { TaskView } from "@/components/task/task-view";
import { apiPaths } from "@/lib/api-paths";
import { requireUser } from "@/server/auth/session";
import { listProjects } from "@/server/data/projects";
import { openTask } from "@/server/workspace-page";

type Props = PageProps<"/[workspace]/[taskKey]">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { workspace, taskKey } = await params;
  const { key, title } = await openTask(workspace, taskKey);
  return { title: `${key} ${title}` };
}

/** A Task, at an address such as /acme/WEB-42. */
export default async function TaskPage({ params }: Props) {
  const { workspace, taskKey } = await params;
  const task = await openTask(workspace, taskKey);
  if (task.key !== taskKey) redirect(`/${workspace}/${task.key}`);

  return (
    <LiveData
      data={{
        [apiPaths.task(workspace, taskKey)]: task,
        [apiPaths.projects(workspace)]: await listProjects(
          await requireUser(),
          workspace,
        ),
      }}
    >
      <TaskView key={taskKey} linkName={workspace} taskKey={taskKey} />
    </LiveData>
  );
}
