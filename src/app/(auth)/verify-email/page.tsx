import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { AuthCard } from "@/components/auth/auth-card";
import { ResendForm } from "@/components/auth/resend-form";
import { textLink } from "@/components/text-link";
import { safeReturnPath, withReturnPath } from "@/lib/return-path";
import { getCurrentUser } from "@/server/auth/session";

export const metadata: Metadata = { title: "Verify your email" };

/** Where the link in a verification email ends up, whether or not it worked. */
export default async function VerifyEmailPage({
  searchParams,
}: PageProps<"/verify-email">) {
  const { next, error } = await searchParams;
  const returnPath = safeReturnPath(next);

  if (!error) {
    if (await getCurrentUser()) redirect(returnPath);
    // Opening a link a second time verifies nothing new and doesn't sign in.
    const signIn = new URLSearchParams({ message: "email-verified" });
    if (returnPath !== "/") signIn.set("next", returnPath);
    redirect(`/sign-in?${signIn}`);
  }

  return (
    <AuthCard
      title="This link doesn't work"
      description="It may have expired, or a newer email has replaced it. Ask for another one below."
      footer={
        <a className={textLink} href={withReturnPath("/sign-in", returnPath)}>
          Back to sign in
        </a>
      }
    >
      <ResendForm returnPath={returnPath} />
    </AuthCard>
  );
}
