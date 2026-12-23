import { asc, eq } from "drizzle-orm";

import {
  canRenameWorkspace,
  linkNameProblem,
  workspaceNameProblem,
} from "../../lib/workspace-rules.ts";
import { member, organization } from "../db/auth-schema.ts";
import { getDatabase } from "../db/index.ts";
import {
  type Caller,
  requireMember,
  type Workspace,
  workspaceFields,
} from "./membership.ts";
import { Refusal } from "./refusal.ts";

function validName(input: unknown): string {
  const name = typeof input === "string" ? input : "";
  const problem = workspaceNameProblem(name);
  if (problem) throw new Refusal("invalid", problem);
  return name.trim();
}

function validLinkName(input: unknown): string {
  const linkName = typeof input === "string" ? input : "";
  const problem = linkNameProblem(linkName);
  if (problem) throw new Refusal("invalid", problem);
  return linkName;
}

/** Creates a Workspace with the caller as its Owner. */
export async function createWorkspace(
  caller: Caller,
  input: { name?: unknown; linkName?: unknown },
): Promise<void> {
  const name = validName(input.name);
  const linkName = validLinkName(input.linkName);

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
  return getDatabase()
    .select(workspaceFields)
    .from(organization)
    .innerJoin(member, eq(member.organizationId, organization.id))
    .where(eq(member.userId, caller.id))
    .orderBy(asc(organization.name), asc(organization.slug));
}

export async function getWorkspace(
  caller: Caller,
  linkName: string,
): Promise<Workspace> {
  return requireMember(caller, linkName);
}

/** Changes the display name. The link name never changes. */
export async function renameWorkspace(
  caller: Caller,
  linkName: string,
  input: { name?: unknown },
): Promise<void> {
  const workspace = await requireMember(caller, linkName);
  if (!canRenameWorkspace(workspace.role)) {
    throw new Refusal(
      "not allowed",
      "Only Admins and Owners can rename a Workspace.",
    );
  }
  await getDatabase()
    .update(organization)
    .set({ name: validName(input.name) })
    .where(eq(organization.id, workspace.id));
}
