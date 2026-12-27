import type { Metadata } from "next";

import { PageHeading } from "@/components/headings";
import { LiveData } from "@/components/live-data";
import { Page } from "@/components/page";
import { MyTasks } from "@/components/task/my-tasks";
import { apiPaths } from "@/lib/api-paths";
import { requireUser } from "@/server/auth/session";
import { listMyTasks } from "@/server/data/tasks";
import { openWorkspace } from "@/server/workspace-page";

type Props = PageProps<"/[workspace]/my-tasks">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { name } = await openWorkspace((await params).workspace);
  return { title: `My Tasks · ${name}` };
}

export default async function MyTasksPage({ params }: Props) {
  const { linkName } = await openWorkspace((await params).workspace);
  const tasks = await listMyTasks(await requireUser(), linkName);

  return (
    <Page>
      <PageHeading>My Tasks</PageHeading>
      <LiveData data={{ [apiPaths.myTasks(linkName)]: tasks }}>
        <MyTasks linkName={linkName} />
      </LiveData>
    </Page>
  );
}
