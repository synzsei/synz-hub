import type { Metadata } from "next";
import Link from "next/link";

import { EditProjectForm } from "@/components/project/edit-project-form";
import { openProject } from "@/server/workspace-page";

type Props = PageProps<"/[workspace]/projects/[prefix]/settings">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { workspace, prefix } = await params;
  return { title: `Settings · ${(await openProject(workspace, prefix)).name}` };
}

export default async function ProjectSettingsPage({ params }: Props) {
  const { workspace, prefix } = await params;
  const { name, description, color } = await openProject(workspace, prefix);

  return (
    <>
      <h1 className="text-2xl font-semibold tracking-tight">
        Project settings
      </h1>
      <EditProjectForm
        linkName={workspace}
        prefix={prefix}
        name={name}
        description={description}
        color={color}
      />
      <p className="text-sm text-muted-foreground">
        The prefix is {prefix}. Every Task Key starts with it, so it can&apos;t
        be changed.
      </p>
      <Link className="underline" href={`/${workspace}/projects/${prefix}`}>
        Back to {name}
      </Link>
    </>
  );
}
