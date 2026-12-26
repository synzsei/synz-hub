import type { Metadata } from "next";

import { LiveData } from "@/components/live-data";
import { Page } from "@/components/page";
import { Inbox } from "@/components/workspace/inbox";
import { apiPaths } from "@/lib/api-paths";
import { requireUser } from "@/server/auth/session";
import { listNotifications } from "@/server/data/notifications";
import { openWorkspace } from "@/server/workspace-page";

type Props = PageProps<"/[workspace]/inbox">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { name } = await openWorkspace((await params).workspace);
  return { title: `Inbox · ${name}` };
}

/** The viewer's own Inbox. Each Workspace has one. */
export default async function InboxPage({ params }: Props) {
  const { linkName } = await openWorkspace((await params).workspace);
  const notifications = await listNotifications(await requireUser(), linkName);

  return (
    <Page>
      <LiveData data={{ [apiPaths.notifications(linkName)]: notifications }}>
        <Inbox linkName={linkName} />
      </LiveData>
    </Page>
  );
}
