import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { AuthCard } from "@/components/auth/auth-card";
import { ResendForm } from "@/components/auth/resend-form";
import { TextLink } from "@/components/text-link";
import { safeReturnPath, withReturnPath } from "@/lib/return-path";
import { getCurrentUser } from "@/server/auth/session";

export const metadata: Metadata = { title: "Check your email" };

export default async function CheckEmailPage({
  searchParams,
}: PageProps<"/check-email">) {
  const returnPath = safeReturnPath((await searchParams).next);
  if (await getCurrentUser()) redirect(returnPath);

  return (
    <AuthCard
      title="Check your email"
      description="Open the link we sent you to verify your email and sign in. It works for one hour. If it isn't there, check your spam folder."
      footer={
        <>
          Used the wrong email?{" "}
          <TextLink href={withReturnPath("/sign-up", returnPath)}>
            Sign up again
          </TextLink>
        </>
      }
    >
      <ResendForm returnPath={returnPath} />
    </AuthCard>
  );
}
