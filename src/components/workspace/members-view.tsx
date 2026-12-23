"use client";

import { Suspense } from "react";

import { SectionHeading } from "@/components/headings";
import { InvitationList } from "@/components/workspace/invitation-list";
import { InviteForm } from "@/components/workspace/invite-form";
import { MemberList } from "@/components/workspace/member-list";
import { apiPaths } from "@/lib/api-paths";
import { can, manageableRoles } from "@/lib/permissions";
import { useLive } from "@/lib/use-live";
import type { OpenWorkspace } from "@/server/data/workspaces";

/** Everyone in a Workspace, and those invited to it. */
export function MembersView({
  linkName,
  ownId,
}: {
  linkName: string;
  ownId: string;
}) {
  const { role } = useLive<OpenWorkspace>(apiPaths.workspace(linkName));
  const managed = manageableRoles(role);

  return (
    <>
      <MemberList linkName={linkName} ownId={ownId} managed={managed} />
      {can(role, "manage members") && (
        <>
          <SectionHeading>Invite someone</SectionHeading>
          <InviteForm linkName={linkName} choices={managed.toReversed()} />
          <SectionHeading>Pending Invitations</SectionHeading>
          {/* Someone who just got a higher Role doesn't have these yet. */}
          <Suspense>
            <InvitationList linkName={linkName} managed={managed} />
          </Suspense>
        </>
      )}
    </>
  );
}
