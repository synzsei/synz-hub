import type { Metadata } from "next";

import { RoleMenu } from "@/components/workspace/role-menu";
import { manageableRoles, roleNames } from "@/lib/permissions";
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
  const choices = manageableRoles(ownRole);

  return (
    <>
      <h1 className="text-2xl font-semibold tracking-tight">Members</h1>
      <ul className="flex flex-col divide-y">
        {members.map(({ userId, name, email, role }) => (
          <li key={userId} className="flex flex-wrap items-center gap-3 py-3">
            <div className="min-w-0 flex-1">
              <p className="font-medium break-words">
                {name}
                {userId === user.id && " (you)"}
              </p>
              <p className="text-sm break-words text-muted-foreground">
                {email}
              </p>
            </div>
            {choices.includes(role) ? (
              <RoleMenu
                linkName={linkName}
                userId={userId}
                name={name}
                role={role}
                choices={choices}
              />
            ) : (
              <p className="text-sm">{roleNames[role]}</p>
            )}
          </li>
        ))}
      </ul>
    </>
  );
}
