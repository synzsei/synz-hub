import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";

import { AuthCard } from "@/components/auth/auth-card";
import { SignOutButton } from "@/components/auth/sign-out-button";
import { QueryProvider } from "@/components/query-provider";
import { buttonVariants } from "@/components/ui/button";
import { AcceptInvitationForm } from "@/components/workspace/accept-invitation-form";
import { TextLink } from "@/components/text-link";
import { aRole } from "@/lib/permissions";
import { withReturnPath } from "@/lib/return-path";
import { type CurrentUser, getCurrentUser } from "@/server/auth/session";
import { openInvitation } from "@/server/data/invitations";
import { Refusal } from "@/server/data/refusal";

export const metadata: Metadata = { title: "Invitation" };

/** Where the link in an Invitation's email leads, signed in or not. */
export default async function InvitationPage({
  params,
}: PageProps<"/invitation/[id]">) {
  const { id } = await params;
  const user = await getCurrentUser();
  if (!user) return <SignInFirst returnPath={`/invitation/${id}`} />;

  const invitation = await openInvitation(user, id).catch((error) => {
    if (error instanceof Refusal) return error;
    throw error;
  });
  if (invitation instanceof Refusal) {
    return <Refused user={user} message={invitation.message} />;
  }
  if (invitation.isMember) redirect(`/${invitation.linkName}`);

  const { workspaceName, linkName, role, invitedBy } = invitation;
  return (
    <AuthCard
      title={`Join ${workspaceName}`}
      description={`${invitedBy} invited you to this Workspace as ${aRole[role]}.`}
      footer={`You're signed in as ${user.email}.`}
    >
      <QueryProvider>
        <AcceptInvitationForm id={id} linkName={linkName} />
      </QueryProvider>
    </AuthCard>
  );
}

/** Says nothing about the Invitation, since anyone could be looking. */
function SignInFirst({ returnPath }: { returnPath: string }) {
  return (
    <AuthCard
      title="You're invited to a Workspace"
      description="To join it, use the email that the Invitation was sent to."
    >
      <div className="flex flex-col gap-2">
        <Link
          className={buttonVariants()}
          href={withReturnPath("/sign-up", returnPath)}
        >
          Sign up
        </Link>
        <Link
          className={buttonVariants({ variant: "outline" })}
          href={withReturnPath("/sign-in", returnPath)}
        >
          Sign in
        </Link>
      </div>
    </AuthCard>
  );
}

function Refused({ user, message }: { user: CurrentUser; message: string }) {
  return (
    <AuthCard
      title="You can't join with this link"
      description={message}
      footer={`You're signed in as ${user.email}.`}
    >
      <div className="flex flex-col items-start gap-4">
        <TextLink className="text-sm" href="/">
          Your Workspaces
        </TextLink>
        <SignOutButton />
      </div>
    </AuthCard>
  );
}
