import Link from "next/link";
import { Suspense } from "react";

import { LiveData } from "@/components/live-data";
import { LiveStatus } from "@/components/live-status";
import { ProjectLinks } from "@/components/project/project-links";
import { RememberWorkspace } from "@/components/workspace/gone-workspace";
import { WorkspaceSwitcher } from "@/components/workspace/workspace-switcher";
import { apiPaths } from "@/lib/api-paths";
import { requireUser } from "@/server/auth/session";
import { listWorkspaces } from "@/server/data/workspaces";
import { openWorkspace, projectsOf } from "@/server/workspace-page";

export default function WorkspaceLayout({
  children,
  params,
}: LayoutProps<"/[workspace]">) {
  return (
    // The attribute gives the page more room: see the app's layout.
    <div data-wide className="flex flex-col gap-6">
      <Suspense>
        <Header params={params} />
      </Suspense>
      <div className="grid gap-6 md:grid-cols-[13rem_minmax(0,1fr)]">
        <Suspense>
          <Sidebar params={params} />
        </Suspense>
        <div className="flex min-w-0 flex-col gap-4 md:col-start-2">
          {children}
        </div>
      </div>
    </div>
  );
}

async function Header({ params }: Pick<LayoutProps<"/[workspace]">, "params">) {
  const current = await openWorkspace((await params).workspace);
  const workspaces = await listWorkspaces(await requireUser());
  // Only what the switcher shows is sent to the browser.
  const choice = ({ name, linkName }: { name: string; linkName: string }) => ({
    name,
    linkName,
  });

  return (
    <header className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
      <RememberWorkspace linkName={current.linkName} />
      <LiveData data={{ [apiPaths.workspace(current.linkName)]: current }}>
        <WorkspaceSwitcher
          linkName={current.linkName}
          workspaces={workspaces.map(choice)}
        />
        <LiveStatus />
      </LiveData>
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

async function Sidebar({
  params,
}: Pick<LayoutProps<"/[workspace]">, "params">) {
  const { linkName } = await openWorkspace((await params).workspace);
  return (
    <LiveData
      data={{ [apiPaths.projects(linkName)]: await projectsOf(linkName) }}
    >
      <ProjectLinks linkName={linkName} />
    </LiveData>
  );
}
