import { beforeAll, expect, inject, test, vi } from "vitest";

import type { Role } from "@/lib/workspace-rules";
import { Refusal } from "@/server/data/refusal";
import {
  createWorkspace,
  getWorkspace,
  listWorkspaces,
  renameWorkspace,
} from "@/server/data/workspaces";
import { getDatabase } from "@/server/db";
import { member, user } from "@/server/db/auth-schema";

beforeAll(() => {
  vi.stubEnv("DATABASE_URL", inject("databaseUrl"));
});

const newLinkName = () => `w-${crypto.randomUUID().slice(0, 30)}`;

async function newUser() {
  const [created] = await getDatabase()
    .insert(user)
    .values({
      name: "Test",
      email: `${crypto.randomUUID()}@example.com`,
      emailVerified: true,
    })
    .returning({ id: user.id });
  return created;
}

async function newMember(owner: { id: string }, linkName: string, role: Role) {
  const { id: organizationId } = await getWorkspace(owner, linkName);
  const created = await newUser();
  await getDatabase()
    .insert(member)
    .values({ organizationId, userId: created.id, role });
  return created;
}

test.concurrent("creating a Workspace makes the User its Owner", async () => {
  const dana = await newUser();
  const linkName = newLinkName();
  expect(await listWorkspaces(dana)).toEqual([]);

  await createWorkspace(dana, { name: "  Acme Studio ", linkName });

  const acme = { name: "Acme Studio", linkName, role: "owner" };
  expect(await getWorkspace(dana, linkName)).toMatchObject(acme);
  expect(await listWorkspaces(dana)).toMatchObject([acme]);
});

test.concurrent(
  "a taken link name is refused, even by two requests at once",
  async () => {
    const [dana, sam] = [await newUser(), await newUser()];
    const linkName = newLinkName();
    const results = await Promise.allSettled([
      createWorkspace(dana, { name: "Dana's", linkName }),
      createWorkspace(sam, { name: "Sam's", linkName }),
    ]);

    const refused = results.filter((result) => result.status === "rejected");
    expect(refused).toHaveLength(1);
    expect(refused[0].reason).toMatchObject({
      reason: "invalid",
      message: "That link name is taken. Try another.",
    });
    const all = [await listWorkspaces(dana), await listWorkspaces(sam)].flat();
    expect(all).toHaveLength(1);
  },
);

test.concurrent.each([
  ["Acme", "ab--cd"],
  ["Acme", "-acme"],
  ["Acme", "acme-"],
  ["Acme", "Acme"],
  ["Acme", "acme.png"],
  ["Acme", "a"],
  ["Acme", "a".repeat(41)],
  ["Acme", ""],
  ["Acme", undefined],
  ["Acme", "api"],
  ["Acme", "sign-in"],
  ["  ", "blank-name"],
  ["\u200b", "invisible-name"],
  ["a".repeat(61), "long-name"],
  ["null\0byte", "null-byte"],
  [undefined, "no-name"],
])("the name %j with link name %j is refused", async (name, linkName) => {
  const dana = await newUser();
  await expect(createWorkspace(dana, { name, linkName })).rejects.toMatchObject(
    { reason: "invalid" },
  );
  expect(await listWorkspaces(dana)).toEqual([]);
});

test.concurrent(
  "Owners and Admins can rename a Workspace, and Contributors can't",
  async () => {
    const owner = await newUser();
    const linkName = newLinkName();
    await createWorkspace(owner, { name: "Before", linkName });
    const admin = await newMember(owner, linkName, "admin");
    const contributor = await newMember(owner, linkName, "contributor");
    const name = async () => (await getWorkspace(owner, linkName)).name;

    await renameWorkspace(owner, linkName, { name: " By the Owner " });
    expect(await name()).toBe("By the Owner");
    await renameWorkspace(admin, linkName, { name: "By an Admin" });
    expect(await name()).toBe("By an Admin");

    await expect(
      renameWorkspace(contributor, linkName, { name: "By a Contributor" }),
    ).rejects.toMatchObject({ reason: "not allowed" });
    await expect(
      renameWorkspace(owner, linkName, { name: " " }),
    ).rejects.toMatchObject({ reason: "invalid" });
    expect(await name()).toBe("By an Admin");
  },
);

test.concurrent(
  "from another Workspace, every function acts as if this one doesn't exist",
  async () => {
    const [dana, sam] = [await newUser(), await newUser()];
    const linkName = newLinkName();
    await createWorkspace(dana, { name: "Dana's", linkName });
    await createWorkspace(sam, { name: "Sam's", linkName: newLinkName() });

    const calls = [
      (workspace: string) => getWorkspace(sam, workspace),
      (workspace: string) => renameWorkspace(sam, workspace, { name: "Mine" }),
      // An invalid request must not reveal more than a valid one.
      (workspace: string) => renameWorkspace(sam, workspace, { name: "" }),
    ];
    for (const call of calls) {
      const refusals = [];
      for (const workspace of [linkName, newLinkName(), "null\0byte"]) {
        const refusal = await call(workspace).catch((error) => error);
        expect(refusal).toBeInstanceOf(Refusal);
        refusals.push({ reason: refusal.reason, message: refusal.message });
      }
      expect(refusals[0].reason).toBe("not found");
      expect(refusals[1]).toEqual(refusals[0]);
      expect(refusals[2]).toEqual(refusals[0]);
    }

    expect((await getWorkspace(dana, linkName)).name).toBe("Dana's");
    expect(await listWorkspaces(sam)).toMatchObject([{ name: "Sam's" }]);
  },
);
