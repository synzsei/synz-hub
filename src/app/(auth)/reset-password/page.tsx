import type { Metadata } from "next";
import Link from "next/link";

import { AuthCard } from "@/components/auth/auth-card";
import { ResetPasswordForm } from "@/components/auth/reset-password-form";

export const metadata: Metadata = {
  title: "Choose a new password",
  // The address contains a one-time token, so don't pass it to other sites.
  referrer: "no-referrer",
};

export default async function ResetPasswordPage({
  searchParams,
}: PageProps<"/reset-password">) {
  const { token } = await searchParams;

  if (typeof token !== "string") {
    return (
      <AuthCard
        title="This link doesn't work"
        description="It has expired or was already used."
        footer={
          <Link className="text-foreground underline" href="/forgot-password">
            Ask for a new link
          </Link>
        }
      />
    );
  }

  return (
    <AuthCard
      title="Choose a new password"
      description="This signs you out everywhere else."
    >
      <ResetPasswordForm token={token} />
    </AuthCard>
  );
}
