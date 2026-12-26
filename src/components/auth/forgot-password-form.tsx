"use client";

import { useState } from "react";

import { Form, Message, TextField } from "@/components/form";
import { InPlace } from "@/components/in-place";
import { authClient } from "@/lib/auth-client";
import { authErrorMessage } from "@/lib/auth-errors";

export function ForgotPasswordForm() {
  const [sent, setSent] = useState(false);

  const form = (
    <Form
      submitLabel="Email me a link"
      onSubmit={async ({ email }) => {
        const { error } = await authClient.requestPasswordReset({
          email,
          redirectTo: "/reset-password",
        });
        if (error) return authErrorMessage(error);
        setSent(true);
      }}
    >
      <TextField label="Email" name="email" type="email" autoComplete="email" />
    </Form>
  );

  return (
    <InPlace isOpen={sent} closed={form}>
      <Message>
        If there&apos;s an account for that email, a link to choose a new
        password is on its way. It works for one hour.
      </Message>
    </InPlace>
  );
}
