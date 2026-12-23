"use client";

import { Message } from "@/components/form";
import { RoleMenu } from "@/components/workspace/role-menu";
import { aRole, type Role, roleNames } from "@/lib/permissions";
import { useAction } from "@/lib/use-change";

type Member = { userId: string; name: string; email: string; role: Role };

/** The Workspace's Members, with controls for those the viewer can manage. */
export function MemberList({
  linkName,
  members,
  ownId,
  managed,
}: {
  linkName: string;
  members: Member[];
  ownId: string;
  managed: Role[];
}) {
  const { run, pending, outcome } = useAction();

  return (
    <>
      {outcome && <Message kind={outcome.kind}>{outcome.text}</Message>}
      <ul
        className="flex flex-col divide-y aria-busy:opacity-60"
        aria-busy={pending}
      >
        {members.map(({ userId, name, email, role }) => (
          <li key={userId} className="flex flex-wrap items-center gap-3 py-3">
            <div className="min-w-0 flex-1">
              <p className="font-medium break-words">
                {name}
                {userId === ownId && " (you)"}
              </p>
              <p className="text-sm break-words text-muted-foreground">
                {email}
              </p>
            </div>
            {managed.includes(role) ? (
              <RoleMenu
                label={`Change the Role of ${name}`}
                role={role}
                choices={managed}
                onChoose={(chosen) =>
                  run(
                    {
                      method: "PATCH",
                      path: `/api/workspaces/${linkName}/members/${userId}`,
                      fields: { role: chosen },
                    },
                    `${name} is now ${aRole[chosen]}.`,
                  )
                }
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
