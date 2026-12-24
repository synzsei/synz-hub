import type { Metadata } from "next";

import { LiveData } from "@/components/live-data";
import { ArchivedProjects } from "@/components/project/project-list";
import { apiPaths } from "@/lib/api-paths";
import { openWorkspace, projectsOf } from "@/server/workspace-page";

type Props = PageProps<"/[workspace]/archived">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { name } = await openWorkspace((await params).workspace);
  return { title: `Archived · ${name}` };
}

export default async function ArchivedPage({ params }: Props) {
  const { linkName } = await openWorkspace((await params).workspace);

  return (
    <>
      <h1 className="text-2xl font-semibold tracking-tight">Archived</h1>
      <LiveData
        data={{ [apiPaths.projects(linkName)]: await projectsOf(linkName) }}
      >
        <ArchivedProjects linkName={linkName} />
      </LiveData>
    </>
  );
}
