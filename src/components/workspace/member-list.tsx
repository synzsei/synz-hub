"use client";

import { useRouter } from "next/navigation";

import { ConfirmButton } from "@/components/confirm-button";
import { Message } from "@/components/form";
import { InPlace } from "@/components/in-place";
import { Row, Rows } from "@/components/rows";
import { RoleMenu } from "@/components/workspace/role-menu";
import { apiPaths } from "@/lib/api-paths";
import { aRole, type Role, roleNames } from "@/lib/permissions";
import { useInstantChange } from "@/lib/use-change";
import { useLive } from "@/lib/use-live";
import type { Member } from "@/server/data/members";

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
  ownId,
  managed,
}: {
  linkName: string;
  ownId: string;
  managed: Role[];
}) {
  const router = useRouter();
  const members = useLive<Member[]>(apiPaths.members(linkName));
  const { change, outcome } = useInstantChange();
  const path = (userId: string) => `${apiPaths.members(linkName)}/${userId}`;
  const edit = (apply: (members: Member[]) => Member[]) => [
    { path: apiPaths.members(linkName), apply },
  ];

  function changeRole({ userId, name }: Member, role: Role) {
    void change(
      {
        method: "PATCH",
        path: path(userId),
        fields: { role },
        edits: edit((members) =>
          members.map((member) =>
            member.userId === userId ? { ...member, role } : member,
          ),
        ),
      },
      `${name} is now ${aRole[role]}.`,
    );
  }

  function remove({ userId, name }: Member) {
    void change(
      {
        method: "DELETE",
        path: path(userId),
        edits: edit((members) =>
          members.filter((member) => member.userId !== userId),
        ),
      },
      `${name} is no longer a Member.`,
    );
  }

  async function leave() {
    if (!(await change({ method: "DELETE", path: path(ownId) }))) return;
    router.replace("/");
    router.refresh();
  }

  return (
    <>
      <InPlace>{outcome && <Message {...outcome} />}</InPlace>
      <Rows aria-label="Members" className="max-w-4xl">
        {members.map((member) => {
          const { userId, name, email, role, openTasks } = member;
          return (
            <Row key={userId} className="flex flex-wrap items-center gap-3">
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
                  onChoose={(chosen) => changeRole(member, chosen)}
                />
              ) : (
                <p className="text-sm">{roleNames[role]}</p>
              )}
              {userId === ownId ? (
                <ConfirmButton
                  title="Leave this Workspace?"
                  description={`You'll lose access right away.${unassigned("Your", openTasks)} To come back, you need a new Invitation.`}
                  confirmLabel="Leave Workspace"
                  onConfirm={leave}
                >
                  Leave
                </ConfirmButton>
              ) : (
                managed.includes(role) && (
                  <ConfirmButton
                    title={`Remove ${name} from this Workspace?`}
                    description={`They'll lose access right away.${unassigned("Their", openTasks)} Their name stays on what they did here, and you can invite them back.`}
                    confirmLabel="Remove Member"
                    onConfirm={() => remove(member)}
                  >
                    Remove<span className="sr-only"> {name}</span>
                  </ConfirmButton>
                )
              )}
            </Row>
          );
        })}
      </Rows>
    </>
  );
}
