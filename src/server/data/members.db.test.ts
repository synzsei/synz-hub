import { beforeAll, expect, inject, test, vi } from "vitest";

import type { Role } from "@/lib/permissions";
import { changeRole, listMembers } from "@/server/data/members";

import {
  expectNoAccess,
  newMember,
  newUser,
  newWorkspace,
} from "../../../tests/workspaces";

beforeAll(() => {
  vi.stubEnv("DATABASE_URL", inject("databaseUrl"));
});

async function rolesIn(owner: { id: string }, linkName: string) {
  const members = await listMembers(owner, linkName);
  return Object.fromEntries(members.map(({ userId, role }) => [userId, role]));
}

test.concurrent("any Member sees every Member, by name", async () => {
  const { owner, linkName } = await newWorkspace();
  const zoe = await newMember(owner, linkName, "contributor", "Zoe");
  const adam = await newMember(owner, linkName, "admin", "adam");

  expect(await listMembers(zoe, linkName)).toEqual([
    { userId: adam.id, name: "adam", email: adam.email, role: "admin" },
    { userId: owner.id, name: "Test", email: owner.email, role: "owner" },
    { userId: zoe.id, name: "Zoe", email: zoe.email, role: "contributor" },
  ]);
});

/** A Workspace with an Owner, an Admin and a Contributor, plus one of each to change. */
async function fullWorkspace() {
  const { owner, linkName } = await newWorkspace();
  const add = (role: Role) => newMember(owner, linkName, role);
  return {
    linkName,
    callers: {
      owner,
      admin: await add("admin"),
      contributor: await add("contributor"),
    },
    others: {
      owner: await add("owner"),
      admin: await add("admin"),
      contributor: await add("contributor"),
    },
  };
}

test.concurrent.each<[caller: Role, from: Role, to: Role]>([
  ["admin", "contributor", "admin"],
  ["admin", "admin", "contributor"],
  ["owner", "contributor", "owner"],
  ["owner", "admin", "owner"],
  ["owner", "owner", "contributor"],
])("an %s can change %s to %s", async (caller, from, to) => {
  const { linkName, callers, others } = await fullWorkspace();
  await changeRole(callers[caller], linkName, others[from].id, { role: to });

  const roles = await rolesIn(callers.owner, linkName);
  expect(roles[others[from].id]).toBe(to);
});

test.concurrent.each<[caller: Role, from: Role, to: Role]>([
  ["admin", "contributor", "owner"],
  ["admin", "admin", "owner"],
  ["admin", "owner", "admin"],
  ["contributor", "contributor", "admin"],
  ["contributor", "admin", "contributor"],
  ["contributor", "contributor", "contributor"],
])("a Member who is %s can't change %s to %s", async (caller, from, to) => {
  const { linkName, callers, others } = await fullWorkspace();
  const before = await rolesIn(callers.owner, linkName);
  await expect(
    changeRole(callers[caller], linkName, others[from].id, { role: to }),
  ).rejects.toMatchObject({ reason: "not allowed" });
  expect(await rolesIn(callers.owner, linkName)).toEqual(before);
});

test.concurrent("nobody can give themselves a higher Role", async () => {
  const { linkName, callers } = await fullWorkspace();
  for (const [caller, role] of [
    [callers.admin, "owner"],
    [callers.contributor, "admin"],
  ] as const) {
    await expect(
      changeRole(caller, linkName, caller.id, { role }),
    ).rejects.toMatchObject({ reason: "not allowed" });
  }
  // The Role is checked before anything in the request.
  await expect(
    changeRole(callers.contributor, linkName, "x", { role: "no" }),
  ).rejects.toMatchObject({ reason: "not allowed" });
});

test.concurrent.each(["member", "Owner", "owner,admin", "", null, ["admin"]])(
  "the Role %j is refused",
  async (role) => {
    const { linkName, callers, others } = await fullWorkspace();
    await expect(
      changeRole(callers.owner, linkName, others.admin.id, { role }),
    ).rejects.toMatchObject({ reason: "invalid" });
    const roles = await rolesIn(callers.owner, linkName);
    expect(roles[others.admin.id]).toBe("admin");
  },
);

test.concurrent("the last Owner can't be demoted", async () => {
  const { owner, linkName } = await newWorkspace();
  const sam = await newMember(owner, linkName, "admin");

  await expect(
    changeRole(owner, linkName, owner.id, { role: "admin" }),
  ).rejects.toMatchObject({
    reason: "not allowed",
    message:
      "A Workspace needs at least one Owner. Make someone else an Owner first.",
  });
  await changeRole(owner, linkName, owner.id, { role: "owner" });

  await changeRole(owner, linkName, sam.id, { role: "owner" });
  await changeRole(owner, linkName, owner.id, { role: "admin" });
  expect(await rolesIn(owner, linkName)).toEqual({
    [owner.id]: "admin",
    [sam.id]: "owner",
  });
});

test.concurrent.each(["each other", "themselves"])(
  "two Owners demoting %s at the same moment leave one of them",
  async (whom) => {
    // One try could pass by luck.
    for (let i = 0; i < 5; i++) {
      const { owner, linkName } = await newWorkspace();
      const sam = await newMember(owner, linkName, "owner");
      const [first, second] =
        whom === "themselves" ? [owner, sam] : [sam, owner];
      const results = await Promise.allSettled([
        changeRole(owner, linkName, first.id, { role: "contributor" }),
        changeRole(sam, linkName, second.id, { role: "contributor" }),
      ]);

      const refused = results.filter((result) => result.status === "rejected");
      expect(refused).toHaveLength(1);
      expect(refused[0].reason).toMatchObject({ reason: "not allowed" });
      const roles = Object.values(await rolesIn(owner, linkName));
      expect(roles.sort()).toEqual(["contributor", "owner"]);
    }
  },
);

test.concurrent(
  "someone who isn't a Member of this Workspace can't be changed from it",
  async () => {
    const [mine, theirs] = [await newWorkspace(), await newWorkspace()];
    const sam = await newMember(theirs.owner, theirs.linkName, "contributor");
    const nobody = await newUser();

    for (const id of [sam.id, nobody.id, crypto.randomUUID(), "x", "null\0"]) {
      await expect(
        changeRole(mine.owner, mine.linkName, id, { role: "admin" }),
      ).rejects.toMatchObject({
        reason: "not found",
        message: "That person isn't a Member of this Workspace.",
      });
    }
    const roles = await rolesIn(theirs.owner, theirs.linkName);
    expect(roles[sam.id]).toBe("contributor");
  },
);

test.concurrent(
  "from another Workspace, every function acts as if this one doesn't exist",
  async () => {
    const { owner, linkName } = await newWorkspace();
    const { owner: sam } = await newWorkspace();

    await expectNoAccess(linkName, [
      (workspace) => listMembers(sam, workspace),
      (workspace) => changeRole(sam, workspace, owner.id, { role: "admin" }),
      (workspace) => changeRole(sam, workspace, owner.id, { role: "no" }),
    ]);
    expect(await rolesIn(owner, linkName)).toEqual({ [owner.id]: "owner" });
  },
);
