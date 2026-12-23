"use client";

import { useRouter } from "next/navigation";

import { authClient } from "@/lib/auth-client";
import { authErrorMessage } from "@/lib/auth-errors";
import { withReturnPath } from "@/lib/return-path";

import { AuthForm, TextField } from "./form";
import { rememberPendingEmail } from "./pending-email";

export function SignInForm({ returnPath }: { returnPath: string }) {
  const router = useRouter();

  return (
    <AuthForm
      submitLabel="Sign in"
      onSubmit={async ({ email, password }) => {
        const { error } = await authClient.signIn.email({ email, password });
        if (error?.code === "EMAIL_NOT_VERIFIED") {
          rememberPendingEmail(email);
          router.push(withReturnPath("/check-email", returnPath));
          return;
        }
        if (error) return authErrorMessage(error);
        // A full page load, so nothing cached while signed out is reused.
        window.location.assign(returnPath);
      }}
    >
      <TextField label="Email" name="email" type="email" autoComplete="email" />
      <TextField
        label="Password"
        name="password"
        type="password"
        autoComplete="current-password"
      />
    </AuthForm>
  );
}
