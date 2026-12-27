import type { Metadata } from "next";

import { PageHeading } from "@/components/headings";
import { Page } from "@/components/page";
import { PageCard } from "@/components/section-card";
import { CreateProjectForm } from "@/components/project/create-project-form";
import { openWorkspace } from "@/server/workspace-page";

type Props = PageProps<"/[workspace]/projects/new">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { name } = await openWorkspace((await params).workspace);
  return { title: `New Project · ${name}` };
}

export default async function NewProjectPage({ params }: Props) {
  const { linkName } = await openWorkspace((await params).workspace);

  return (
    <Page>
      <PageHeading>New Project</PageHeading>
      <PageCard>
        <CreateProjectForm linkName={linkName} />
      </PageCard>
    </Page>
  );
}
