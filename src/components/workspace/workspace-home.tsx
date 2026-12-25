"use client";

import { PageHeading } from "@/components/headings";
import { ProjectList } from "@/components/project/project-list";
import { NoRows } from "@/components/rows";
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
      <PageHeading>{name}</PageHeading>
      {projects.length === 0 && (
        <NoRows>
          There are no Projects yet. A Project is a named body of work with its
          own Tasks.
        </NoRows>
      )}
      <ProjectList linkName={linkName} projects={projects} />
    </>
  );
}
