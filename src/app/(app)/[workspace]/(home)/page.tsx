import type { Metadata } from "next";

import { LiveData } from "@/components/live-data";
import { Page } from "@/components/page";
import { Home } from "@/components/workspace/home";
import { apiPaths } from "@/lib/api-paths";
import { dayAt } from "@/lib/days";
import { requireUser } from "@/server/auth/session";
import { listMyTasks } from "@/server/data/tasks";
import { openWorkspace, projectsOf } from "@/server/workspace-page";

type Props = PageProps<"/[workspace]">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { name } = await openWorkspace((await params).workspace);
  return { title: `Home · ${name}` };
}

export default async function HomePage({ params }: Props) {
  const { linkName } = await openWorkspace((await params).workspace);
  const [projects, tasks] = await Promise.all([
    projectsOf(linkName),
    listMyTasks(await requireUser(), linkName),
  ]);

  return (
    <Page>
      <LiveData
        data={{
          [apiPaths.projects(linkName)]: projects,
          [apiPaths.myTasks(linkName)]: tasks,
        }}
      >
        <Home
          linkName={linkName}
          earliestDay={dayAt(new Date(), "Etc/GMT+12")}
        />
      </LiveData>
    </Page>
  );
}
