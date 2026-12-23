import type { Metadata } from "next";

import { MemberList } from "@/components/workspace/member-list";
import { manageableRoles } from "@/lib/permissions";
import { requireUser } from "@/server/auth/session";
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
  const members = await listMembers(user, linkName);

  return (
    <>
      <h1 className="text-2xl font-semibold tracking-tight">Members</h1>
      <MemberList
        linkName={linkName}
        members={members}
        ownId={user.id}
        managed={manageableRoles(ownRole)}
      />
    </>
  );
}
