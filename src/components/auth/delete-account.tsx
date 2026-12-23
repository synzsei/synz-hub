"use client";

import { Form, TextField } from "@/components/form";
import { SectionHeading } from "@/components/headings";
import { TextLink } from "@/components/text-link";
import { authClient } from "@/lib/auth-client";
import { authErrorMessage } from "@/lib/auth-errors";
import { FRESH_MINUTES } from "@/lib/auth-rules";

type Props = {
  email: string;
  hasPassword: boolean;
  signedInJustNow: boolean;
  onlyOwnerOf: { name: string; linkName: string }[];
};

/** Deletes the User's account, once they confirm who they are. */
export function DeleteAccount(props: Props) {
  return (
    <section
      aria-labelledby="delete-account"
      className="flex flex-col gap-4 border-t pt-6"
    >
      <SectionHeading id="delete-account">Delete your account</SectionHeading>
      <p>
        This erases your name and email and takes you out of all your
        Workspaces. Your Tasks there become unassigned. Projects, Tasks and
        Comments you made stay, by &ldquo;Deleted User&rdquo;. It can&apos;t be
        undone.
      </p>
      <NextStep {...props} />
    </section>
  );
}

function NextStep({ email, hasPassword, signedInJustNow, onlyOwnerOf }: Props) {
  if (onlyOwnerOf.length > 0) {
    return (
      <div className="flex flex-col gap-2">
        <p>
          You&apos;re the only Owner of these Workspaces. Make someone else an
          Owner, or delete the Workspace first:
        </p>
        <ul className="list-disc pl-5">
          {onlyOwnerOf.map(({ name, linkName }) => (
            <li key={linkName}>
              <TextLink href={`/${linkName}/members`}>{name}</TextLink>
            </li>
          ))}
        </ul>
      </div>
    );
  }

  if (!hasPassword && !signedInJustNow) {
    return (
      <Form
        submitVariant="outline"
        submitLabel="Confirm it's you with Google"
        onSubmit={async () => {
          // If this works, it leaves for Google's page.
          const { error } = await authClient.signIn.social({
            provider: "google",
            callbackURL: "/account",
            errorCallbackURL: "/account",
          });
          if (error) return authErrorMessage(error);
        }}
      >
        <p>
          Sign in with Google again first. Then come back here within{" "}
          {FRESH_MINUTES} minutes to delete your account.
        </p>
      </Form>
    );
  }

  return (
    <Form
      submitVariant="destructive"
      submitLabel={`Delete ${email} for good`}
      onSubmit={async ({ password }) => {
        const { error } = await authClient.deleteUser({ password });
        if (error) return authErrorMessage(error);
        // A full page load, so nothing of theirs stays in the browser's memory.
        // eslint-disable-next-line @next/next/no-location-assign-relative-destination
        window.location.assign("/sign-in?message=account-deleted");
      }}
    >
      {hasPassword && (
        <TextField
          label="Your password"
          name="password"
          type="password"
          autoComplete="current-password"
        />
      )}
    </Form>
  );
}
