import type { Metadata } from "next";
import Link from "next/link";

import { CreateWorkspaceForm } from "@/components/workspace/create-workspace-form";
import { requireUser } from "@/server/auth/session";
import { listWorkspaces } from "@/server/data/workspaces";

export const metadata: Metadata = { title: "Create a Workspace" };

export default async function NewWorkspacePage() {
  const workspaces = await listWorkspaces(await requireUser());
  const isFirst = workspaces.length === 0;

  return (
    <>
      <h1 className="text-2xl font-semibold tracking-tight">
        {isFirst ? "Name your first Workspace" : "Create a Workspace"}
      </h1>
      <p className="text-muted-foreground">
        A Workspace is the space your team shares. Nobody outside it can see
        what&apos;s inside.
      </p>
      <CreateWorkspaceForm />
      {!isFirst && (
        <Link className="underline" href="/">
          Your Workspaces
        </Link>
      )}
      <Link className="underline" href="/account">
        Your account
      </Link>
    </>
  );
}
