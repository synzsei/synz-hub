import type { Metadata } from "next";

import { PageHeading } from "@/components/headings";
import { LiveData } from "@/components/live-data";
import { Page } from "@/components/page";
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
    <Page>
      <PageHeading>Archived</PageHeading>
      <LiveData
        data={{ [apiPaths.projects(linkName)]: await projectsOf(linkName) }}
      >
        <ArchivedProjects linkName={linkName} />
      </LiveData>
    </Page>
  );
}
