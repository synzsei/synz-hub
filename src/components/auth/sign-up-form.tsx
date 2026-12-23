"use client";

import { useRouter } from "next/navigation";

import { authClient } from "@/lib/auth-client";
import { authErrorMessage } from "@/lib/auth-errors";
import { PASSWORD_MAX_LENGTH, PASSWORD_MIN_LENGTH } from "@/lib/auth-rules";
import { withReturnPath } from "@/lib/return-path";

import { AuthForm, TextField } from "./form";
import { rememberPendingEmail } from "./pending-email";

export function SignUpForm({ returnPath }: { returnPath: string }) {
  const router = useRouter();

  return (
    <AuthForm
      submitLabel="Sign up"
      onSubmit={async ({ name, email, password }) => {
        if (!name.trim()) return "Enter your name.";
        const { error } = await authClient.signUp.email({
          name: name.trim(),
          email,
          password,
          callbackURL: withReturnPath("/verify-email", returnPath),
        });
        if (error) return authErrorMessage(error);
        rememberPendingEmail(email);
        router.push(withReturnPath("/check-email", returnPath));
      }}
    >
      <TextField label="Name" name="name" autoComplete="name" maxLength={100} />
      <TextField label="Email" name="email" type="email" autoComplete="email" />
      <TextField
        label="Password"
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
