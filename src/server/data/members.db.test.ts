import { beforeAll, expect, inject, test, vi } from "vitest";

import type { Role } from "@/lib/permissions";
import {
  acceptInvitation,
  invite,
  listOwnInvitations,
} from "@/server/data/invitations";
import { changeRole, listMembers, removeMember } from "@/server/data/members";
import { getWorkspace, listWorkspaces } from "@/server/data/workspaces";

import {
  expectNoAccess,
  newMember,
  newUser,
  newWorkspace,
  severalTimes,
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
    {
      userId: adam.id,
      name: "adam",
      email: adam.email,
      role: "admin",
      openTasks: 0,
    },
    {
      userId: owner.id,
      name: "Test",
      email: owner.email,
      role: "owner",
      openTasks: 0,
    },
    {
      userId: zoe.id,
      name: "Zoe",
      email: zoe.email,
      role: "contributor",
      openTasks: 0,
    },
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
    await severalTimes(async () => {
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
    });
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
      await expect(
        removeMember(mine.owner, mine.linkName, id),
      ).rejects.toMatchObject({ reason: "not found" });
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
      (workspace) => removeMember(sam, workspace, owner.id),
      (workspace) => removeMember(sam, workspace, sam.id),
    ]);
    expect(await rolesIn(owner, linkName)).toEqual({ [owner.id]: "owner" });
  },
);

test.concurrent.each<[caller: Role, target: Role, allowed: boolean]>([
  ["owner", "owner", true],
  ["owner", "admin", true],
  ["owner", "contributor", true],
  ["admin", "admin", true],
  ["admin", "contributor", true],
  ["admin", "owner", false],
  ["contributor", "contributor", false],
  ["contributor", "admin", false],
])(
  "a Member who is %s removing one who is %s: %s",
  async (caller, target, allowed) => {
    const { linkName, callers, others } = await fullWorkspace();
    const removed = others[target];
    const removing = removeMember(callers[caller], linkName, removed.id);

    if (allowed) await removing;
    else {
      await expect(removing).rejects.toMatchObject({ reason: "not allowed" });
    }
    const roles = await rolesIn(callers.owner, linkName);
    expect(removed.id in roles).toBe(!allowed);
    expect(Object.keys(roles)).toHaveLength(allowed ? 5 : 6);
  },
);

test.concurrent.each<Role>(["owner", "admin", "contributor"])(
  "a Member who is %s can leave, and has no access from then on",
  async (role) => {
    const { linkName, callers } = await fullWorkspace();
    const leaver = callers[role];
    await removeMember(leaver, linkName, leaver.id);

    await expectNoAccess(linkName, [
      (workspace) => getWorkspace(leaver, workspace),
      (workspace) => listMembers(leaver, workspace),
      (workspace) => removeMember(leaver, workspace, leaver.id),
    ]);
    expect(await listWorkspaces(leaver)).toEqual([]);
  },
);

test.concurrent(
  "the only Owner can't leave, and is told what to do",
  async () => {
    const { owner, linkName } = await newWorkspace();
    await newMember(owner, linkName, "admin");
    await expect(removeMember(owner, linkName, owner.id)).rejects.toMatchObject(
      {
        reason: "not allowed",
        message:
          "A Workspace needs at least one Owner. Make someone else an Owner first, or delete the Workspace.",
      },
    );
    expect(await listMembers(owner, linkName)).toHaveLength(2);
  },
);

test.concurrent(
  "two Owners leaving at the same moment leave one of them",
  async () => {
    await severalTimes(async () => {
      const { owner, linkName } = await newWorkspace();
      const sam = await newMember(owner, linkName, "owner");
      const results = await Promise.allSettled([
        removeMember(owner, linkName, owner.id),
        removeMember(sam, linkName, sam.id),
      ]);
      const left = results.map(({ status }) => status).sort();
      expect(left).toEqual(["fulfilled", "rejected"]);
    });
  },
);

test.concurrent(
  "a Former Member who's invited back is the same Member, with the new Role",
  async () => {
    const { owner, linkName } = await newWorkspace();
    const sam = await newMember(owner, linkName, "admin");
    await removeMember(owner, linkName, sam.id);

    const ownInvitation = async () => (await listOwnInvitations(sam))[0]?.id;
    expect(await ownInvitation()).toBeUndefined();
    await invite(owner, linkName, { email: sam.email, role: "contributor" });
    const id = (await ownInvitation())!;
    await acceptInvitation(sam, id);
    expect(await rolesIn(owner, linkName)).toEqual({
      [owner.id]: "owner",
      [sam.id]: "contributor",
    });

    // The Invitation they came back with doesn't work a second time.
    await removeMember(owner, linkName, sam.id);
    await expect(acceptInvitation(sam, id)).rejects.toMatchObject({
      message: expect.stringContaining("already used"),
    });
  },
);
