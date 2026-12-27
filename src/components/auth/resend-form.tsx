"use client";

import { useState, useSyncExternalStore } from "react";

import { Form, Message, TextField } from "@/components/form";
import { InPlace } from "@/components/in-place";
import { authClient } from "@/lib/auth-client";
import { authErrorMessage } from "@/lib/auth-errors";
import { withReturnPath } from "@/lib/return-path";

import { readPendingEmail, rememberPendingEmail } from "./pending-email";

const noChanges = () => () => {};

/** Sends another verification email, asking for the address if it isn't known. */
export function ResendForm({ returnPath }: { returnPath: string }) {
  const known = useSyncExternalStore(noChanges, readPendingEmail, () => "");
  const [sent, setSent] = useState(false);

  return (
    <div className="flex flex-col gap-4">
      <InPlace>
        {sent && (
          <Message>
            If that email still needs verifying, a new link is on its way.
          </Message>
        )}
      </InPlace>
      <Form
        submitLabel="Send another email"
        onSubmit={async ({ email }) => {
          setSent(false);
          const { error } = await authClient.sendVerificationEmail({
            email,
            callbackURL: withReturnPath("/verify-email", returnPath),
          });
          if (error) return authErrorMessage(error);
          rememberPendingEmail(email);
          setSent(true);
        }}
      >
        <TextField
          key={known}
          label="Email"
          name="email"
          type="email"
          autoComplete="email"
          defaultValue={known}
        />
      </Form>
    </div>
  );
}
