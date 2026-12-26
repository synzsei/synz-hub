"use client";

import { Message } from "@/components/form";
import { InPlace } from "@/components/in-place";
import { Row, Rows } from "@/components/rows";
import { Button } from "@/components/ui/button";
import { apiPaths } from "@/lib/api-paths";
import { type Role, roleNames } from "@/lib/permissions";
import { useInstantChange } from "@/lib/use-change";
import { useLive } from "@/lib/use-live";
import type { PendingInvitation } from "@/server/data/invitations";

function expiry(daysLeft: number) {
  if (daysLeft === 0) return "Expired";
  return `Expires in ${daysLeft} ${daysLeft === 1 ? "day" : "days"}`;
}

/** Pending Invitations, with controls for those the viewer can manage. */
export function InvitationList({
  linkName,
  managed,
}: {
  linkName: string;
  managed: Role[];
}) {
  const list = apiPaths.invitations(linkName);
  const invitations = useLive<PendingInvitation[]>(list);
  const { change, outcome } = useInstantChange();

  function resend({ id, email }: PendingInvitation) {
    void change(
      { method: "POST", path: `${list}/${id}/resend` },
      `The Invitation to ${email} is on its way again.`,
    );
  }

  function cancel({ id, email }: PendingInvitation) {
    void change(
      {
        method: "DELETE",
        path: `${list}/${id}`,
        edits: [
          {
            path: list,
            apply: (invitations: PendingInvitation[]) =>
              invitations.filter((invitation) => invitation.id !== id),
          },
        ],
      },
      `The Invitation to ${email} is canceled.`,
    );
  }

  return (
    <>
      <InPlace>{outcome && <Message {...outcome} />}</InPlace>
      {invitations.length === 0 && (
        <p className="text-sm text-muted-foreground">No pending Invitations.</p>
      )}
      <Rows within="card" aria-label="Pending Invitations">
        {invitations.map((invitation) => {
          const { id, email, role, daysLeft } = invitation;
          return (
            <Row key={id} className="flex flex-wrap items-center gap-3">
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
                    onClick={() => resend(invitation)}
                  >
                    Resend<span className="sr-only"> to {email}</span>
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => cancel(invitation)}
                  >
                    Cancel
                    <span className="sr-only"> Invitation to {email}</span>
                  </Button>
                </div>
              )}
            </Row>
          );
        })}
      </Rows>
    </>
  );
}
