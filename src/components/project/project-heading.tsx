"use client";

import { PageHeading } from "@/components/headings";
import { ProjectDot } from "@/components/project/project-color";
import { TextLink } from "@/components/text-link";
import { useProject } from "@/lib/use-project";

type Props = { linkName: string; prefix: string };

/** A Project's name and description, above its Tasks. */
export function ProjectHeading({ linkName, prefix }: Props) {
  const { name, description, color } = useProject(linkName, prefix);

  return (
    <>
      <PageHeading
        actions={
          <TextLink
            className="text-sm"
            href={`/${linkName}/projects/${prefix}/settings`}
          >
            Project settings
          </TextLink>
        }
      >
        <ProjectDot color={color} className="mr-2 inline-block" />
        {name}
      </PageHeading>
      {description && (
        <p className="whitespace-pre-line text-muted-foreground">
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
    <TextLink href={`/${linkName}/projects/${prefix}`}>Back to {name}</TextLink>
  );
}
