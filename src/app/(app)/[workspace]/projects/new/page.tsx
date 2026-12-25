import type { Metadata } from "next";

import { PageHeading } from "@/components/headings";
import { CreateProjectForm } from "@/components/project/create-project-form";
import { Card, CardContent } from "@/components/ui/card";
import { openWorkspace } from "@/server/workspace-page";

type Props = PageProps<"/[workspace]/projects/new">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { name } = await openWorkspace((await params).workspace);
  return { title: `New Project · ${name}` };
}

export default async function NewProjectPage({ params }: Props) {
  const { linkName } = await openWorkspace((await params).workspace);

  return (
    <>
      <PageHeading>New Project</PageHeading>
      <Card className="max-w-4xl">
        <CardContent>
          <CreateProjectForm linkName={linkName} />
        </CardContent>
      </Card>
    </>
  );
}
