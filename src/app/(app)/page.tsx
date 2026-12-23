import { redirect } from "next/navigation";
import { Suspense } from "react";

import { PageHeading } from "@/components/headings";
import { Loading } from "@/components/loading";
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
    <Suspense fallback={<Loading />}>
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
    <>
      <PageHeading>
        {workspaces.length > 0 ? "Your Workspaces" : "You're invited"}
      </PageHeading>
      {invitations.length > 0 && (
        <ul className="flex flex-col gap-2">
          {invitations.map(({ id, workspaceName }) => (
            <li key={id}>
              <TextLink href={`/invitation/${id}`}>
                Join {workspaceName}
              </TextLink>
            </li>
          ))}
        </ul>
      )}
      {workspaces.length > 0 && (
        <ul className="flex flex-col gap-2">
          {workspaces.map(({ name, linkName }) => (
            <li key={linkName}>
              <TextLink href={`/${linkName}`}>{name}</TextLink>
            </li>
          ))}
        </ul>
      )}
      <TextLink href="/new-workspace">Create a Workspace</TextLink>
      <TextLink href="/account">Your account</TextLink>
    </>
  );
}
