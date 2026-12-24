import type { Metadata } from "next";

import { PageHeading } from "@/components/headings";
import { DeleteAccount } from "@/components/auth/delete-account";
import { SignOutButton } from "@/components/auth/sign-out-button";
import { Message } from "@/components/form";
import { TextLink } from "@/components/text-link";
import { googleErrorMessage } from "@/lib/auth-errors";
import { requireUser, signedInJustNow } from "@/server/auth/session";
import { getAccount } from "@/server/data/accounts";

export const metadata: Metadata = { title: "Your account" };

export default async function AccountPage({
  searchParams,
}: PageProps<"/account">) {
  const user = await requireUser();
  const [account, isRecent, { error }] = await Promise.all([
    getAccount(user),
    signedInJustNow(),
    searchParams,
  ]);

  return (
    <>
      <PageHeading>Your account</PageHeading>
      {/* From Google, when they went there to confirm who they are. */}
      {typeof error === "string" && (
        <Message kind="error">{googleErrorMessage(error)}</Message>
      )}
      <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-2">
        <dt className="text-muted-foreground">Name</dt>
        <dd>{user.name}</dd>
        <dt className="text-muted-foreground">Email</dt>
        <dd>{user.email}</dd>
      </dl>
      <TextLink href="/">Your Workspaces</TextLink>
      <SignOutButton />
      <DeleteAccount
        email={user.email}
        signedInJustNow={isRecent}
        {...account}
      />
    </>
  );
}
