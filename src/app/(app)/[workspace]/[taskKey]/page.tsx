import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { LiveData } from "@/components/live-data";
import { Page } from "@/components/page";
import { TaskView } from "@/components/task/task-view";
import { apiPaths } from "@/lib/api-paths";
import { requireUser } from "@/server/auth/session";
import { listTimeline } from "@/server/data/timeline";
import { openTask, openWorkspace, projectsOf } from "@/server/workspace-page";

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

  const user = await requireUser();
  const [open, projects, timeline] = await Promise.all([
    openWorkspace(workspace),
    projectsOf(workspace),
    listTimeline(user, workspace, taskKey),
  ]);

  return (
    <Page>
      <LiveData
        data={{
          [apiPaths.workspace(workspace)]: open,
          [apiPaths.timeline(workspace, taskKey)]: timeline,
          [apiPaths.task(workspace, taskKey)]: task,
          [apiPaths.projects(workspace)]: projects,
        }}
      >
        <TaskView
          key={taskKey}
          linkName={workspace}
          taskKey={taskKey}
          viewer={{ userId: user.id, name: user.name }}
        />
      </LiveData>
    </Page>
  );
}
