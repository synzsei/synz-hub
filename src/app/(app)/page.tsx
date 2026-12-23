import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";

import { Loading } from "@/components/loading";
import { requireUser } from "@/server/auth/session";
import { listWorkspaces } from "@/server/data/workspaces";

/** Leads to the User's Workspace, or lets them choose if there are several. */
export default function HomePage() {
  return (
    <Suspense fallback={<Loading />}>
      <Home />
    </Suspense>
  );
}

async function Home() {
  const workspaces = await listWorkspaces(await requireUser());
  if (workspaces.length === 0) redirect("/new-workspace");
  if (workspaces.length === 1) redirect(`/${workspaces[0].linkName}`);

  return (
    <>
      <h1 className="text-2xl font-semibold tracking-tight">
        Your Workspaces
      </h1>
      <ul className="flex flex-col gap-2">
        {workspaces.map(({ name, linkName }) => (
          <li key={linkName}>
            <Link className="underline" href={`/${linkName}`}>
              {name}
            </Link>
          </li>
        ))}
      </ul>
      <Link className="underline" href="/new-workspace">
        Create a Workspace
      </Link>
      <Link className="underline" href="/account">
        Your account
      </Link>
    </>
  );
}
