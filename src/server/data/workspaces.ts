import { asc, eq } from "drizzle-orm";

import { can } from "../../lib/permissions.ts";
import {
  linkNameProblem,
  workspaceNameProblem,
} from "../../lib/workspace-rules.ts";
import { member, organization } from "../db/auth-schema.ts";
import { getDatabase } from "../db/index.ts";
import { checked } from "./input.ts";
import {
  type Caller,
  changeMembership,
  requireMember,
  type Workspace,
  workspacesOf,
} from "./membership.ts";
import { Refusal } from "./refusal.ts";

/** Creates a Workspace with the caller as its Owner. */
export async function createWorkspace(
  caller: Caller,
  input: { name?: unknown; linkName?: unknown },
): Promise<void> {
  const name = checked(input.name, workspaceNameProblem);
  const linkName = checked(input.linkName, linkNameProblem);

  // Better Auth would save the Workspace and its Owner separately. Failing in
  // between would leave a Workspace that nobody can open or delete.
  await getDatabase().transaction(async (tx) => {
    const [created] = await tx
      .insert(organization)
      .values({ name, slug: linkName })
      .onConflictDoNothing({ target: organization.slug })
      .returning({ id: organization.id });
    if (!created) {
      throw new Refusal("invalid", "That link name is taken. Try another.");
    }
    await tx.insert(member).values({
      organizationId: created.id,
      userId: caller.id,
      role: "owner",
    });
  });
}

/** The caller's own Workspaces, by name. */
export async function listWorkspaces(caller: Caller): Promise<Workspace[]> {
  return workspacesOf(caller).orderBy(
    asc(organization.name),
    asc(organization.slug),
  );
}

/** A Workspace as its own screens show it. */
export type OpenWorkspace = Pick<Workspace, "name" | "linkName" | "role">;

export async function getWorkspace(
  caller: Caller,
  linkName: string,
): Promise<OpenWorkspace> {
  const { name, role } = await requireMember(caller, linkName);
  return { name, linkName, role };
}

/** Changes the display name. The link name never changes. */
export async function renameWorkspace(
  caller: Caller,
  linkName: string,
  input: { name?: unknown },
): Promise<void> {
  const workspace = await requireMember(caller, linkName);
  if (!can(workspace.role, "rename workspace")) {
    throw new Refusal(
      "not allowed",
      "Only Admins and Owners can rename a Workspace.",
    );
  }
  await getDatabase()
    .update(organization)
    .set({ name: checked(input.name, workspaceNameProblem) })
    .where(eq(organization.id, workspace.id));
}

/**
 * Deletes a Workspace and everything in it for good. The caller types its name,
 * so nobody deletes the wrong one.
 */
export async function deleteWorkspace(
  caller: Caller,
  linkName: string,
  input: { name?: unknown },
): Promise<void> {
  await changeMembership(caller, linkName, async (tx, workspace) => {
    if (!can(workspace.role, "delete workspace")) {
      throw new Refusal(
        "not allowed",
        "Only an Owner can delete the Workspace.",
      );
    }
    checked(input.name, (name) =>
      name === workspace.name
        ? null
        : `To delete it, type the Workspace's name exactly: ${workspace.name}`,
    );
    // Its other tables follow, through "on delete cascade".
    await tx.delete(organization).where(eq(organization.id, workspace.id));
  });
}
