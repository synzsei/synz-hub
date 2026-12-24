"use client";

import Link from "next/link";

import { ProjectDot } from "@/components/project/project-color";
import { ProjectProgress } from "@/components/project/project-progress";
import { apiPaths } from "@/lib/api-paths";
import { useLive } from "@/lib/use-live";
import type { ListedProject } from "@/server/data/projects";
import type { OpenWorkspace } from "@/server/data/workspaces";

/** A Workspace's name and its Projects with their Progress. */
export function WorkspaceHome({ linkName }: { linkName: string }) {
  const { name } = useLive<OpenWorkspace>(apiPaths.workspace(linkName));
  const projects = useLive<ListedProject[]>(apiPaths.projects(linkName));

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
    </>
  );
}
