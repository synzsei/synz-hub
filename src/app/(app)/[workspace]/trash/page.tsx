import type { Metadata } from "next";

import { LiveData } from "@/components/live-data";
import { Page } from "@/components/page";
import { Trash } from "@/components/workspace/trash";
import { apiPaths } from "@/lib/api-paths";
import { requireUser } from "@/server/auth/session";
import { listTrash } from "@/server/data/trash";
import { openWorkspace } from "@/server/workspace-page";

type Props = PageProps<"/[workspace]/trash">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { name } = await openWorkspace((await params).workspace);
  return { title: `Trash · ${name}` };
}

export default async function TrashPage({ params }: Props) {
  const workspace = await openWorkspace((await params).workspace);
  const { linkName } = workspace;

  return (
    <Page>
      <LiveData
        data={{
          [apiPaths.workspace(linkName)]: workspace,
          [apiPaths.trash(linkName)]: await listTrash(
            await requireUser(),
            linkName,
          ),
        }}
      >
        <Trash linkName={linkName} />
      </LiveData>
    </Page>
  );
}
