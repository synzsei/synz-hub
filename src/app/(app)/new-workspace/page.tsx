import type { Metadata } from "next";

import { PageHeading } from "@/components/headings";
import { CreateWorkspaceForm } from "@/components/workspace/create-workspace-form";
import { TextLink } from "@/components/text-link";
import { Card, CardContent } from "@/components/ui/card";
import { requireUser } from "@/server/auth/session";
import { listWorkspaces } from "@/server/data/workspaces";

export const metadata: Metadata = { title: "Create a Workspace" };

export default async function NewWorkspacePage() {
  const workspaces = await listWorkspaces(await requireUser());
  const isFirst = workspaces.length === 0;

  return (
    <>
      <PageHeading>
        {isFirst ? "Name your first Workspace" : "Create a Workspace"}
      </PageHeading>
      <p className="text-muted-foreground">
        A Workspace is the space your team shares. Nobody outside it can see
        what&apos;s inside.
      </p>
      <Card className="max-w-4xl">
        <CardContent>
          <CreateWorkspaceForm />
        </CardContent>
      </Card>
      {!isFirst && <TextLink href="/">Your Workspaces</TextLink>}
      <TextLink href="/account">Your account</TextLink>
    </>
  );
}
