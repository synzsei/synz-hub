import { Suspense } from "react";

import { LiveData } from "@/components/live-data";
import { RememberWorkspace } from "@/components/workspace/gone-workspace";
import { Sidebar } from "@/components/workspace/sidebar";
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
    // The attribute gives this the whole screen: see the app's layout.
    <div
      data-wide
      className="flex min-h-dvh flex-col md:grid md:grid-cols-[13rem_minmax(0,1fr)]"
    >
      <a
        href="#page"
        className="sr-only focus:not-sr-only focus:absolute focus:z-50 focus:rounded-md focus:bg-popover focus:px-3 focus:py-2 focus:underline"
      >
        Skip to the page
      </a>
      <div className="flex flex-col gap-2 border-b bg-muted p-2 md:sticky md:top-0 md:h-dvh md:overflow-y-auto md:border-r md:border-b-0">
        <Suspense>
          <WorkspaceSidebar params={params} />
        </Suspense>
      </div>
      <div
        id="page"
        tabIndex={-1}
        className="flex min-w-0 grow flex-col gap-4 px-(--gutter) pb-6 outline-none [--gutter:1rem]"
      >
        {children}
      </div>
    </div>
  );
}

async function WorkspaceSidebar({
  params,
}: Pick<LayoutProps<"/[workspace]">, "params">) {
  const current = await openWorkspace((await params).workspace);
  const { linkName } = current;
  const user = await requireUser();
  const [workspaces, unread, projects] = await Promise.all([
    listWorkspaces(user),
    countUnread(user, linkName),
    projectsOf(linkName),
  ]);

  return (
    <>
      <RememberWorkspace linkName={linkName} />
      <LiveData
        data={{
          [apiPaths.workspace(linkName)]: current,
          [apiPaths.unread(linkName)]: unread,
          [apiPaths.projects(linkName)]: projects,
        }}
      >
        <Sidebar
          linkName={linkName}
          // Only what the switcher shows is sent to the browser.
          workspaces={workspaces.map(({ name, linkName }) => ({
            name,
            linkName,
          }))}
        />
      </LiveData>
    </>
  );
}
