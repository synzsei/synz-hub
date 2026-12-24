import type { Metadata } from "next";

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
    <>
      <h1 className="text-2xl font-semibold tracking-tight">New Project</h1>
      <CreateProjectForm linkName={linkName} />
    </>
  );
}
