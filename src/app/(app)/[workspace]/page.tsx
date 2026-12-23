import type { Metadata } from "next";
import Link from "next/link";

import { ProjectDot } from "@/components/project/project-color";
import { ProjectProgress } from "@/components/project/project-progress";
import { buttonVariants } from "@/components/ui/button";
import { requireUser } from "@/server/auth/session";
import { listProjects } from "@/server/data/projects";
import { openWorkspace } from "@/server/workspace-page";

type Props = PageProps<"/[workspace]">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { name } = await openWorkspace((await params).workspace);
  return { title: name };
}

export default async function WorkspacePage({ params }: Props) {
  const { name, linkName } = await openWorkspace((await params).workspace);
  const projects = await listProjects(await requireUser(), linkName);

  return (
    <>
      <h1 className="text-2xl font-semibold tracking-tight break-words">
        {name}
      </h1>
      {projects.length === 0 && (
        <p className="text-muted-foreground">
          There are no Projects yet. A Project is a named body of work with its
          own Tasks.
        </p>
      )}
      <ul className="flex flex-col divide-y">
        {projects.map((project) => (
          <li key={project.prefix}>
            <Link
              className="flex items-center gap-3 py-3 hover:underline"
              href={`/${linkName}/projects/${project.prefix}`}
            >
              <ProjectDot color={project.color} />
              <span className="min-w-0 font-medium break-words">
                {project.name}
              </span>
              <span className="ml-auto shrink-0">
                <ProjectProgress progress={project.progress} />
              </span>
            </Link>
          </li>
        ))}
      </ul>
      <Link
        className={buttonVariants({ className: "self-start" })}
        href={`/${linkName}/projects/new`}
      >
        New Project
      </Link>
    </>
  );
}
