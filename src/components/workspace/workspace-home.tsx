"use client";

import { ProjectList } from "@/components/project/project-list";
import { apiPaths } from "@/lib/api-paths";
import { useLive } from "@/lib/use-live";
import type { ListedProject } from "@/server/data/projects";
import type { OpenWorkspace } from "@/server/data/workspaces";

/** A Workspace's name and its Projects with their Progress. */
export function WorkspaceHome({ linkName }: { linkName: string }) {
  const { name } = useLive<OpenWorkspace>(apiPaths.workspace(linkName));
  const projects = useLive<ListedProject[]>(apiPaths.projects(linkName)).filter(
    ({ isArchived }) => !isArchived,
  );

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
      <ProjectList linkName={linkName} projects={projects} />
    </>
  );
}
