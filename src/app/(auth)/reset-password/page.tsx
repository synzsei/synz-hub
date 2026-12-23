import type { Metadata } from "next";

import { AuthCard } from "@/components/auth/auth-card";
import { ResetPasswordForm } from "@/components/auth/reset-password-form";
import { TextLink } from "@/components/text-link";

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
        footer={<TextLink href="/forgot-password">Ask for a new link</TextLink>}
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
