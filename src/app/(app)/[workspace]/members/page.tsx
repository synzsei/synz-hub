import type { Metadata } from "next";

import { PageHeading } from "@/components/headings";
import { LiveData } from "@/components/live-data";
import { Page } from "@/components/page";
import { MembersView } from "@/components/workspace/members-view";
import { apiPaths } from "@/lib/api-paths";
import { can } from "@/lib/permissions";
import { requireUser } from "@/server/auth/session";
import { listInvitations } from "@/server/data/invitations";
import { listMembers } from "@/server/data/members";
import { openWorkspace } from "@/server/workspace-page";

type Props = PageProps<"/[workspace]/members">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { name } = await openWorkspace((await params).workspace);
  return { title: `Members · ${name}` };
}

export default async function MembersPage({ params }: Props) {
  const workspace = await openWorkspace((await params).workspace);
  const { linkName, role } = workspace;
  const user = await requireUser();
  const [members, invitations] = await Promise.all([
    listMembers(user, linkName),
    can(role, "manage members") && listInvitations(user, linkName),
  ]);

  return (
    <Page>
      <PageHeading>Members</PageHeading>
      <LiveData
        data={{
          [apiPaths.workspace(linkName)]: workspace,
          [apiPaths.members(linkName)]: members,
          ...(invitations && { [apiPaths.invitations(linkName)]: invitations }),
        }}
      >
        <MembersView linkName={linkName} ownId={user.id} />
      </LiveData>
    </Page>
  );
}
