import type { Metadata } from "next";
import Link from "next/link";

import { LiveData } from "@/components/live-data";
import { buttonVariants } from "@/components/ui/button";
import { WorkspaceHome } from "@/components/workspace/workspace-home";
import { apiPaths } from "@/lib/api-paths";
import { openWorkspace, projectsOf } from "@/server/workspace-page";

type Props = PageProps<"/[workspace]">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { name } = await openWorkspace((await params).workspace);
  return { title: name };
}

export default async function WorkspacePage({ params }: Props) {
  const workspace = await openWorkspace((await params).workspace);
  const { linkName } = workspace;

  return (
    <>
      <LiveData
        data={{
          [apiPaths.workspace(linkName)]: workspace,
          [apiPaths.projects(linkName)]: await projectsOf(linkName),
        }}
      >
        <WorkspaceHome linkName={linkName} />
      </LiveData>
      <Link
        className={buttonVariants({ className: "self-start" })}
        href={`/${linkName}/projects/new`}
      >
        New Project
      </Link>
    </>
  );
}
