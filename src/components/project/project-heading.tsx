"use client";

import Link from "next/link";

import { ProjectDot } from "@/components/project/project-color";
import { useProject } from "@/lib/use-project";

type Props = { linkName: string; prefix: string };

/** A Project's name and description, above its Tasks. */
export function ProjectHeading({ linkName, prefix }: Props) {
  const { name, description, color } = useProject(linkName, prefix);

  return (
    <>
      <div className="flex items-start gap-3">
        <h1 className="flex min-w-0 flex-1 items-baseline gap-2 text-2xl font-semibold tracking-tight">
          <ProjectDot color={color} className="size-3" />
          <span className="min-w-0 break-words">{name}</span>
        </h1>
        <Link
          className="text-sm underline"
          href={`/${linkName}/projects/${prefix}/settings`}
        >
          Project settings
        </Link>
      </div>
      {description && (
        <p className="break-words whitespace-pre-line text-muted-foreground">
          {description}
        </p>
      )}
    </>
  );
}

/** Leads from a Project's settings to its Tasks. */
export function BackToProject({ linkName, prefix }: Props) {
  const { name } = useProject(linkName, prefix);
  return (
    <Link className="underline" href={`/${linkName}/projects/${prefix}`}>
      Back to {name}
    </Link>
  );
}
