"use client";

import { ArchiveIcon, PlusIcon, Trash2Icon } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

import { ProjectDot } from "@/components/project/project-color";
import { apiPaths } from "@/lib/api-paths";
import { useLive } from "@/lib/use-live";
import type { ListedProject } from "@/server/data/projects";

const ITEM =
  "flex min-w-0 items-center gap-2 rounded-md px-2 py-1.5 hover:bg-muted aria-[current=page]:bg-muted aria-[current=page]:font-medium";

/** The Workspace's Projects, for the sidebar. */
export function ProjectLinks({ linkName }: { linkName: string }) {
  const projects = useLive<ListedProject[]>(apiPaths.projects(linkName));
  const pathname = usePathname();
  const active = projects.filter(({ isArchived }) => !isArchived);
  const current = (href: string) => (pathname === href ? "page" : undefined);

  return (
    <nav aria-label="Projects" className="text-sm">
      <h2 className="px-2 pb-1 font-medium text-muted-foreground">Projects</h2>
      <ul>
        {active.map(({ name, prefix, color }) => {
          const href = `/${linkName}/projects/${prefix}`;
          return (
            <li key={prefix}>
              <Link href={href} aria-current={current(href)} className={ITEM}>
                <ProjectDot color={color} />
                <span className="truncate">{name}</span>
              </Link>
            </li>
          );
        })}
      </ul>
      <Link
        href={`/${linkName}/projects/new`}
        aria-current={current(`/${linkName}/projects/new`)}
        className={ITEM}
      >
        <PlusIcon aria-hidden className="-mx-0.5 size-3.5 shrink-0" />
        New Project
      </Link>
      {active.length < projects.length && (
        <Link
          href={`/${linkName}/archived`}
          aria-current={current(`/${linkName}/archived`)}
          className={ITEM}
        >
          <ArchiveIcon aria-hidden className="-mx-0.5 size-3.5 shrink-0" />
          Archived
        </Link>
      )}
      <Link
        href={`/${linkName}/trash`}
        aria-current={current(`/${linkName}/trash`)}
        className={ITEM}
      >
        <Trash2Icon aria-hidden className="-mx-0.5 size-3.5 shrink-0" />
        Trash
      </Link>
    </nav>
  );
}
