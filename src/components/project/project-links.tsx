"use client";

import { ArchiveIcon, PlusIcon, Trash2Icon } from "lucide-react";

import { ProjectDot } from "@/components/project/project-color";
import { SidebarLink } from "@/components/workspace/sidebar-link";
import { apiPaths } from "@/lib/api-paths";
import { useLive } from "@/lib/use-live";
import type { ListedProject } from "@/server/data/projects";

/** The Workspace's Projects, for the sidebar. */
export function ProjectLinks({ linkName }: { linkName: string }) {
  const projects = useLive<ListedProject[]>(apiPaths.projects(linkName));
  const active = projects.filter(({ isArchived }) => !isArchived);

  return (
    <nav aria-label="Projects">
      <h2 className="px-2 pb-1 text-sm font-medium text-muted-foreground">
        Projects
      </h2>
      <ul>
        {active.map(({ name, prefix, color }) => (
          <li key={prefix}>
            <SidebarLink href={`/${linkName}/projects/${prefix}`}>
              {/* As wide as an icon, so that all names line up. */}
              <ProjectDot color={color} className="mx-[3px]" />
              <span className="truncate">{name}</span>
            </SidebarLink>
          </li>
        ))}
      </ul>
      <SidebarLink href={`/${linkName}/projects/new`} icon={PlusIcon}>
        New Project
      </SidebarLink>
      {active.length < projects.length && (
        <SidebarLink href={`/${linkName}/archived`} icon={ArchiveIcon}>
          Archived
        </SidebarLink>
      )}
      <SidebarLink href={`/${linkName}/trash`} icon={Trash2Icon}>
        Trash
      </SidebarLink>
    </nav>
  );
}
