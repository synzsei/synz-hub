"use client";

import { Message } from "@/components/form";
import { ConfirmButton } from "@/components/confirm-button";
import { RoleMenu } from "@/components/workspace/role-menu";
import { aRole, type Role, roleNames } from "@/lib/permissions";
import { useAction } from "@/lib/use-change";

type Member = {
  userId: string;
  name: string;
  email: string;
  role: Role;
  openTasks: number;
};

/** Says what happens to the open Tasks of someone who leaves or is removed. */
function unassigned(whose: string, count: number) {
  if (count === 0) return "";
  return count === 1
    ? ` ${whose} 1 open Task becomes unassigned.`
    : ` ${whose} ${count} open Tasks become unassigned.`;
}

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
  const path = (userId: string) =>
    `/api/workspaces/${linkName}/members/${userId}`;

  return (
    <>
      {outcome && <Message kind={outcome.kind}>{outcome.text}</Message>}
      <ul
        className="flex flex-col divide-y aria-busy:opacity-60"
        aria-label="Members"
        aria-busy={pending}
      >
        {members.map(({ userId, name, email, role, openTasks }) => (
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
                      path: path(userId),
                      fields: { role: chosen },
                    },
                    `${name} is now ${aRole[chosen]}.`,
                  )
                }
              />
            ) : (
              <p className="text-sm">{roleNames[role]}</p>
            )}
            {userId === ownId ? (
              <ConfirmButton
                title="Leave this Workspace?"
                description={`You'll lose access right away.${unassigned("Your", openTasks)} To come back, you need a new Invitation.`}
                confirmLabel="Leave Workspace"
                onConfirm={() =>
                  run({ method: "DELETE", path: path(userId) }, { goTo: "/" })
                }
              >
                Leave
              </ConfirmButton>
            ) : (
              managed.includes(role) && (
                <ConfirmButton
                  title={`Remove ${name} from this Workspace?`}
                  description={`They'll lose access right away.${unassigned("Their", openTasks)} Their name stays on what they did here, and you can invite them back.`}
                  confirmLabel="Remove Member"
                  onConfirm={() =>
                    run(
                      { method: "DELETE", path: path(userId) },
                      `${name} is no longer a Member.`,
                    )
                  }
                >
                  Remove<span className="sr-only"> {name}</span>
                </ConfirmButton>
              )
            )}
          </li>
        ))}
      </ul>
    </>
  );
}
