import type { Metadata } from "next";

import { openWorkspace } from "@/server/workspace-page";

type Props = PageProps<"/[workspace]">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { name } = await openWorkspace((await params).workspace);
  return { title: name };
}

/** A placeholder until Projects arrive in ticket 13. */
export default async function WorkspacePage({ params }: Props) {
  const { name } = await openWorkspace((await params).workspace);

  return (
    <>
      <h1 className="text-2xl font-semibold tracking-tight break-words">
        {name}
      </h1>
      <p className="text-muted-foreground">Projects are coming next.</p>
    </>
  );
}
