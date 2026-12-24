import Link from "next/link";
import { Suspense } from "react";

import { LiveData } from "@/components/live-data";
import { LiveStatus } from "@/components/live-status";
import { ProjectLinks } from "@/components/project/project-links";
import { RememberWorkspace } from "@/components/workspace/gone-workspace";
import { InboxLink } from "@/components/workspace/inbox-link";
import { Search } from "@/components/workspace/search";
import { WorkspaceSwitcher } from "@/components/workspace/workspace-switcher";
import { apiPaths } from "@/lib/api-paths";
import { requireUser } from "@/server/auth/session";
import { countUnread } from "@/server/data/notifications";
import { listWorkspaces } from "@/server/data/workspaces";
import { openWorkspace, projectsOf } from "@/server/workspace-page";

export default function WorkspaceLayout({
  children,
  params,
}: LayoutProps<"/[workspace]">) {
  return (
    // The attribute gives the page more room: see the app's layout.
    <div data-wide className="flex flex-col gap-6">
      <a
        href="#page"
        className="sr-only focus:not-sr-only focus:self-start focus:underline"
      >
        Skip to the page
      </a>
      <Suspense>
        <Header params={params} />
      </Suspense>
      <div className="grid grid-cols-[minmax(0,1fr)] gap-6 md:grid-cols-[13rem_minmax(0,1fr)]">
        <Suspense>
          <Sidebar params={params} />
        </Suspense>
        <div
          id="page"
          tabIndex={-1}
          className="flex min-w-0 flex-col gap-4 outline-none md:col-start-2"
        >
          {children}
        </div>
      </div>
    </div>
  );
}

async function Header({ params }: Pick<LayoutProps<"/[workspace]">, "params">) {
  const current = await openWorkspace((await params).workspace);
  const user = await requireUser();
  const [workspaces, unread] = await Promise.all([
    listWorkspaces(user),
    countUnread(user, current.linkName),
  ]);
  // Only what the switcher shows is sent to the browser.
  const choice = ({ name, linkName }: { name: string; linkName: string }) => ({
    name,
    linkName,
  });

  return (
    <header className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
      <RememberWorkspace linkName={current.linkName} />
      <LiveData
        data={{
          [apiPaths.workspace(current.linkName)]: current,
          [apiPaths.unread(current.linkName)]: unread,
        }}
      >
        <WorkspaceSwitcher
          linkName={current.linkName}
          workspaces={workspaces.map(choice)}
        />
        <Search linkName={current.linkName} />
        <LiveStatus />
        <nav className="flex flex-wrap gap-x-4 gap-y-2 md:ml-auto">
          <Link className="underline" href={`/${current.linkName}/my-tasks`}>
            My Tasks
          </Link>
          <InboxLink linkName={current.linkName} />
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
      </LiveData>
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
