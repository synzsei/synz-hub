import { PageHeading } from "@/components/headings";
import { LeaveGoneWorkspace } from "@/components/workspace/gone-workspace";
import { TextLink } from "@/components/text-link";

/**
 * Also shown for Workspaces the User doesn't belong to, so it must not hint at
 * which of the two happened.
 */
export function PageNotFound() {
  return (
    <>
      <LeaveGoneWorkspace />
      <PageHeading>Page not found</PageHeading>
      <p className="text-muted-foreground">
        This page doesn&apos;t exist, or you don&apos;t have access to it.
      </p>
      <TextLink href="/">Go to your Workspaces</TextLink>
    </>
  );
}
