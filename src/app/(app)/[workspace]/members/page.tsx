import type { Metadata } from "next";

import { InvitationList } from "@/components/workspace/invitation-list";
import { InviteForm } from "@/components/workspace/invite-form";
import { MemberList } from "@/components/workspace/member-list";
import { can, manageableRoles } from "@/lib/permissions";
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
  const { linkName, role: ownRole } = await openWorkspace(
    (await params).workspace,
  );
  const user = await requireUser();
  const canInvite = can(ownRole, "manage members");
  const managed = manageableRoles(ownRole);
  const [members, invitations] = await Promise.all([
    listMembers(user, linkName),
    canInvite ? listInvitations(user, linkName) : [],
  ]);

  return (
    <>
      <h1 className="text-2xl font-semibold tracking-tight">Members</h1>
      <MemberList
        linkName={linkName}
        members={members}
        ownId={user.id}
        managed={managed}
      />
      {canInvite && (
        <>
          <h2 className="text-lg font-semibold tracking-tight">
            Invite someone
          </h2>
          <InviteForm linkName={linkName} choices={managed.toReversed()} />
          <h2 className="text-lg font-semibold tracking-tight">
            Pending Invitations
          </h2>
          <InvitationList
            linkName={linkName}
            invitations={invitations}
            managed={managed}
          />
        </>
      )}
    </>
  );
}
