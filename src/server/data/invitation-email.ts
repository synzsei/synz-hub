import { aRole, type Role } from "../../lib/permissions.ts";
import { INVITATION_DAYS } from "../../lib/invitation-rules.ts";
import { appUrls } from "../app-url.ts";
import type { Email } from "../email.ts";

/** Names are typed by Users, so one could try to add lines of its own. */
const oneLine = (text: string) => text.replace(/[\p{Cc}\p{Zl}\p{Zp}]+/gu, " ");

export function invitationEmail(invitation: {
  id: string;
  email: string;
  role: Role;
  workspaceName: string;
  invitedBy: string;
}): Email {
  const workspace = oneLine(invitation.workspaceName);
  const invitedBy = oneLine(invitation.invitedBy);
  const url = new URL(`/invitation/${invitation.id}`, appUrls()[0]);

  return {
    to: invitation.email,
    subject: `Join ${workspace} on Synz Hub`,
    text: `Hi,

${invitedBy} invited you to join the Workspace "${workspace}" on Synz Hub as ${aRole[invitation.role]}.

Open this link to join:

${url}

It works for ${INVITATION_DAYS} days, and only for a Synz Hub account with the email ${invitation.email}. If you didn't expect this, ignore this email.`,
  };
}
