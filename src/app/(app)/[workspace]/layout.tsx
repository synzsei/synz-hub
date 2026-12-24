import Link from "next/link";
import { Suspense } from "react";

import { RememberWorkspace } from "@/components/workspace/gone-workspace";
import { WorkspaceSwitcher } from "@/components/workspace/workspace-switcher";
import { requireUser } from "@/server/auth/session";
import { listWorkspaces } from "@/server/data/workspaces";
import { openWorkspace } from "@/server/workspace-page";

export default function WorkspaceLayout({
  children,
  params,
}: LayoutProps<"/[workspace]">) {
  return (
    <>
      <Suspense>
        <Header params={params} />
      </Suspense>
      {children}
    </>
  );
}

async function Header({
  params,
}: Pick<LayoutProps<"/[workspace]">, "params">) {
  const current = await openWorkspace((await params).workspace);
  const workspaces = await listWorkspaces(await requireUser());
  // Only what the switcher shows is sent to the browser.
  const choice = ({ name, linkName }: typeof current) => ({ name, linkName });

  return (
    <header className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
      <RememberWorkspace linkName={current.linkName} />
      <WorkspaceSwitcher
        current={choice(current)}
        workspaces={workspaces.map(choice)}
      />
      <nav className="ml-auto flex shrink-0 gap-4">
        <Link className="underline" href={`/${current.linkName}/members`}>
          Members
        </Link>
        <Link className="underline" href={`/${current.linkName}/settings`}>
          Settings
        </Link>
        <Link className="underline" href="/account">
          Your account
        </Link>
      </nav>
    </header>
  );
}
