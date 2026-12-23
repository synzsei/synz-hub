"use client";

import { Message } from "@/components/form";
import { Button } from "@/components/ui/button";
import { type Role, roleNames } from "@/lib/permissions";
import { useAction } from "@/lib/use-change";

type Invitation = { id: string; email: string; role: Role; daysLeft: number };

function expiry(daysLeft: number) {
  if (daysLeft === 0) return "Expired";
  return `Expires in ${daysLeft} ${daysLeft === 1 ? "day" : "days"}`;
}

/** Pending Invitations, with controls for those the viewer can manage. */
export function InvitationList({
  linkName,
  invitations,
  managed,
}: {
  linkName: string;
  invitations: Invitation[];
  managed: Role[];
}) {
  const { run, pending, outcome } = useAction();
  const path = (id: string) => `/api/workspaces/${linkName}/invitations/${id}`;

  return (
    <>
      {outcome && <Message kind={outcome.kind}>{outcome.text}</Message>}
      {invitations.length === 0 && (
        <p className="text-sm text-muted-foreground">No pending Invitations.</p>
      )}
      <ul
        className="flex flex-col divide-y aria-busy:opacity-60"
        aria-label="Pending Invitations"
        aria-busy={pending}
      >
        {invitations.map(({ id, email, role, daysLeft }) => (
          <li key={id} className="flex flex-wrap items-center gap-3 py-3">
            <div className="min-w-0 flex-1">
              <p className="font-medium break-words">{email}</p>
              <p className="text-sm text-muted-foreground">
                {roleNames[role]} · {expiry(daysLeft)}
              </p>
            </div>
            {managed.includes(role) && (
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() =>
                    run(
                      { method: "POST", path: `${path(id)}/resend` },
                      `The Invitation to ${email} is on its way again.`,
                    )
                  }
                >
                  Resend<span className="sr-only"> to {email}</span>
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() =>
                    run(
                      { method: "DELETE", path: path(id) },
                      `The Invitation to ${email} is canceled.`,
                    )
                  }
                >
                  Cancel<span className="sr-only"> Invitation to {email}</span>
                </Button>
              </div>
            )}
          </li>
        ))}
      </ul>
    </>
  );
}
