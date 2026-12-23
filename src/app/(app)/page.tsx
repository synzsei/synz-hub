import Link from "next/link";
import { Suspense } from "react";

import { ForgetPendingEmail } from "@/components/auth/forget-pending-email";
import { Loading } from "@/components/loading";
import { requireUser } from "@/server/auth/session";

/** A placeholder until Workspaces arrive in ticket 06. */
export default function HomePage() {
  return (
    <Suspense fallback={<Loading />}>
      <Home />
    </Suspense>
  );
}

async function Home() {
  const user = await requireUser();

  return (
    <>
      <ForgetPendingEmail />
      <h1 className="text-2xl font-semibold tracking-tight">
        Welcome, {user.name}
      </h1>
      <p className="text-muted-foreground">
        You&apos;re signed in. Workspaces are coming next.
      </p>
      <Link className="underline" href="/account">
        Your account
      </Link>
    </>
  );
}
