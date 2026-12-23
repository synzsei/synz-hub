import type { Metadata } from "next";
import Link from "next/link";

import { ProjectDot } from "@/components/project/project-color";
import { openProject } from "@/server/workspace-page";

type Props = PageProps<"/[workspace]/projects/[prefix]">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { workspace, prefix } = await params;
  return { title: (await openProject(workspace, prefix)).name };
}

/** Its Tasks arrive in ticket 14. */
export default async function ProjectPage({ params }: Props) {
  const { workspace, prefix } = await params;
  const { name, description, color } = await openProject(workspace, prefix);

  return (
    <>
      <div className="flex items-start gap-3">
        <h1 className="flex min-w-0 flex-1 items-baseline gap-2 text-2xl font-semibold tracking-tight">
          <ProjectDot color={color} className="size-3" />
          <span className="min-w-0 break-words">{name}</span>
        </h1>
        <Link
          className="text-sm underline"
          href={`/${workspace}/projects/${prefix}/settings`}
        >
          Project settings
        </Link>
      </div>
      {description && (
        <p className="break-words whitespace-pre-line text-muted-foreground">
          {description}
        </p>
      )}
      <p className="text-muted-foreground">Tasks are coming next.</p>
    </>
  );
}
