import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";

import { AuthCard } from "@/components/auth/auth-card";
import { GoogleSignIn } from "@/components/auth/google-sign-in";
import { SignInForm } from "@/components/auth/sign-in-form";
import { Message } from "@/components/form";
import { googleErrorMessage } from "@/lib/auth-errors";
import { safeReturnPath, withReturnPath } from "@/lib/return-path";
import { googleKeys } from "@/server/auth/google";
import { getCurrentUser } from "@/server/auth/session";

export const metadata: Metadata = { title: "Sign in" };

const MESSAGES: Record<string, string> = {
  "password-changed": "Your password was changed. Sign in with the new one.",
  "account-deleted": "Your account is deleted.",
  "email-verified": "Your email is verified. Sign in to continue.",
};

export default async function SignInPage({
  searchParams,
}: PageProps<"/sign-in">) {
  const { next, message, error } = await searchParams;
  const returnPath = safeReturnPath(next);
  if (await getCurrentUser()) redirect(returnPath);

  const text = typeof message === "string" ? MESSAGES[message] : undefined;

  return (
    <AuthCard
      title="Sign in"
      footer={
        <>
          New here?{" "}
          <Link
            className="text-foreground underline"
            href={withReturnPath("/sign-up", returnPath)}
          >
            Sign up
          </Link>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        {text && <Message>{text}</Message>}
        {typeof error === "string" && (
          <Message kind="error">{googleErrorMessage(error)}</Message>
        )}
        {googleKeys() && <GoogleSignIn returnPath={returnPath} />}
        <SignInForm returnPath={returnPath} />
        <Link className="text-sm underline" href="/forgot-password">
          Forgot your password?
        </Link>
      </div>
    </AuthCard>
  );
}
