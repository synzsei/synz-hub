"use client";

import { useRouter } from "next/navigation";

import { authClient } from "@/lib/auth-client";
import { authErrorMessage } from "@/lib/auth-errors";
import { PASSWORD_MAX_LENGTH, PASSWORD_MIN_LENGTH } from "@/lib/auth-rules";

import { AuthForm, TextField } from "./form";

export function ResetPasswordForm({ token }: { token: string }) {
  const router = useRouter();

  return (
    <AuthForm
      submitLabel="Save new password"
      onSubmit={async ({ password }) => {
        const { error } = await authClient.resetPassword({
          newPassword: password,
          token,
        });
        if (error) return authErrorMessage(error);
        router.replace("/sign-in?message=password-changed");
      }}
    >
      <TextField
        label="New password"
        name="password"
        type="password"
        autoComplete="new-password"
        minLength={PASSWORD_MIN_LENGTH}
        maxLength={PASSWORD_MAX_LENGTH}
        hint={`At least ${PASSWORD_MIN_LENGTH} characters.`}
      />
    </AuthForm>
  );
}
