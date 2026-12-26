import { redirect } from "next/navigation";
import { Suspense } from "react";

import { PageHeading } from "@/components/headings";
import { Page } from "@/components/page";
import { StartShapes } from "@/components/page-shapes";
import { Row, Rows } from "@/components/rows";
import { TextLink } from "@/components/text-link";
import { requireUser } from "@/server/auth/session";
import { listOwnInvitations } from "@/server/data/invitations";
import { listWorkspaces } from "@/server/data/workspaces";

/**
 * Leads to the User's Workspace, or lets them choose if there are several.
 * Someone without one joins those they're invited to, or creates their own.
 */
export default function HomePage() {
  return (
    <Suspense fallback={<StartShapes />}>
      <Home />
    </Suspense>
  );
}

async function Home() {
  const user = await requireUser();
  const workspaces = await listWorkspaces(user);
  if (workspaces.length === 1) redirect(`/${workspaces[0].linkName}`);
  const invitations = await listOwnInvitations(user);
  if (workspaces.length + invitations.length === 0) redirect("/new-workspace");

  return (
    <Page>
      <PageHeading>
        {workspaces.length > 0 ? "Your Workspaces" : "You're invited"}
      </PageHeading>
      {invitations.length > 0 && (
        <Rows>
          {invitations.map(({ id, workspaceName }) => (
            <Row key={id}>
              <TextLink href={`/invitation/${id}`}>
                Join {workspaceName}
              </TextLink>
            </Row>
          ))}
        </Rows>
      )}
      {workspaces.length > 0 && (
        <Rows>
          {workspaces.map(({ name, linkName }) => (
            <Row key={linkName}>
              <TextLink href={`/${linkName}`}>{name}</TextLink>
            </Row>
          ))}
        </Rows>
      )}
      <TextLink href="/new-workspace">Create a Workspace</TextLink>
      <TextLink href="/account">Your account</TextLink>
    </Page>
  );
}
