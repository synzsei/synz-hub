import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";

import { AuthCard } from "@/components/auth/auth-card";
import { GoogleSignIn } from "@/components/auth/google-sign-in";
import { SignUpForm } from "@/components/auth/sign-up-form";
import { safeReturnPath, withReturnPath } from "@/lib/return-path";
import { googleKeys } from "@/server/auth/google";
import { getCurrentUser } from "@/server/auth/session";

export const metadata: Metadata = { title: "Sign up" };

export default async function SignUpPage({
  searchParams,
}: PageProps<"/sign-up">) {
  const returnPath = safeReturnPath((await searchParams).next);
  if (await getCurrentUser()) redirect(returnPath);

  return (
    <AuthCard
      title="Sign up"
      footer={
        <>
          Already have an account?{" "}
          <Link
            className="text-foreground underline"
            href={withReturnPath("/sign-in", returnPath)}
          >
            Sign in
          </Link>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        {googleKeys() && <GoogleSignIn returnPath={returnPath} />}
        <SignUpForm returnPath={returnPath} />
      </div>
    </AuthCard>
  );
}
