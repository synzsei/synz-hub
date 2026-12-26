"use client";

import Link from "next/link";

import { ProjectDot } from "@/components/project/project-color";
import { ProjectProgress } from "@/components/project/project-progress";
import { NoRows, Row, Rows } from "@/components/rows";
import { apiPaths } from "@/lib/api-paths";
import { useLive } from "@/lib/use-live";
import type { ListedProject } from "@/server/data/projects";

/** Projects with their Progress. */
export function ProjectList({
  linkName,
  projects,
  within,
}: {
  linkName: string;
  projects: ListedProject[];
  within?: "card";
}) {
  return (
    <Rows within={within}>
      {projects.map(({ prefix, name, color, progress }) => (
        <Row key={prefix}>
          <Link
            className="flex items-center gap-3 hover:underline"
            href={`/${linkName}/projects/${prefix}`}
          >
            <ProjectDot color={color} />
            <span className="min-w-0 font-medium break-words">{name}</span>
            <span className="ml-auto shrink-0">
              <ProjectProgress progress={progress} />
            </span>
          </Link>
        </Row>
      ))}
    </Rows>
  );
}

/** The Archived Projects, which everyday views leave out. */
export function ArchivedProjects({ linkName }: { linkName: string }) {
  const projects = useLive<ListedProject[]>(apiPaths.projects(linkName)).filter(
    ({ isArchived }) => isArchived,
  );

  if (projects.length === 0) {
    return (
      <NoRows>
        No Project is archived. You can archive one in its settings, to keep it
        without having it in the way.
      </NoRows>
    );
  }
  return <ProjectList linkName={linkName} projects={projects} />;
}
