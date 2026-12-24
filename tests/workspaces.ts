// Users and Workspaces for the data layer's tests.
import { expect } from "vitest";

import type { Role } from "@/lib/permissions";
import { requireMember } from "@/server/data/membership";
import { Refusal } from "@/server/data/refusal";
import { createProject } from "@/server/data/projects";
import { listTimeline } from "@/server/data/timeline";
import { createWorkspace } from "@/server/data/workspaces";
import { getDatabase } from "@/server/db";
import { member, user } from "@/server/db/auth-schema";

export const newLinkName = () => `w-${crypto.randomUUID().slice(0, 30)}`;

export async function newUser(name = "Test") {
  const [created] = await getDatabase()
    .insert(user)
    .values({
      name,
      email: `${crypto.randomUUID()}@example.com`,
      emailVerified: true,
    })
    .returning({ id: user.id, name: user.name, email: user.email });
  return created;
}

/** A new Workspace and its Owner. */
export async function newWorkspace(name = "Test") {
  const owner = await newUser();
  const linkName = newLinkName();
  await createWorkspace(owner, { name, linkName });
  return { owner, linkName };
}

export async function newMember(
  owner: { id: string },
  linkName: string,
  role: Role,
  name?: string,
) {
  const { id: organizationId } = await requireMember(owner, linkName);
  const created = await newUser(name);
  await getDatabase()
    .insert(member)
    .values({ organizationId, userId: created.id, role });
  return created;
}

/**
 * Checks that each call, made by someone outside this Workspace, is refused
 * exactly as if the Workspace didn't exist.
 */
export async function expectNoAccess(
  linkName: string,
  calls: ((linkName: string) => Promise<unknown>)[],
) {
  for (const call of calls) {
    const refusals = [];
    for (const workspace of [linkName, newLinkName(), "null\0byte"]) {
      const refusal = await call(workspace).catch((error: unknown) => error);
      if (!(refusal instanceof Refusal)) throw refusal ?? new Error("Allowed.");
      refusals.push({ reason: refusal.reason, message: refusal.message });
    }
    expect(refusals[0].reason).toBe("not found");
    expect(refusals[1]).toEqual(refusals[0]);
    expect(refusals[2]).toEqual(refusals[0]);
  }
}

/**
 * Runs a test of two things happening at once a few times over, since one try
 * could pass by luck. All at once, because each query to Neon takes a while.
 */
export const severalTimes = (run: () => Promise<void>) =>
  Promise.all([run(), run(), run()]);

/** A new Workspace with one Project, whose prefix is WEB. */
export async function newProject() {
  const workspace = await newWorkspace();
  await createProject(workspace.owner, workspace.linkName, {
    name: "Website",
    prefix: "WEB",
    color: "blue",
  });
  return { ...workspace, prefix: "WEB" };
}

/** A Task's Activity Entries, without the Comments. */
export const listActivity = async (...task: Parameters<typeof listTimeline>) =>
  (await listTimeline(...task)).filter((item) => item.kind === "activity");
