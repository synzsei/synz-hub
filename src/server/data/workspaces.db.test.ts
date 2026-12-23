import { beforeAll, expect, inject, test, vi } from "vitest";

import {
  acceptInvitation,
  invite,
  listOwnInvitations,
} from "@/server/data/invitations";
import { listMembers } from "@/server/data/members";
import {
  createWorkspace,
  deleteWorkspace,
  getWorkspace,
  listWorkspaces,
  renameWorkspace,
} from "@/server/data/workspaces";

import {
  expectNoAccess,
  newLinkName,
  newMember,
  newUser,
  newWorkspace,
} from "../../../tests/workspaces";

beforeAll(() => {
  vi.stubEnv("DATABASE_URL", inject("databaseUrl"));
});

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

    await expectNoAccess(linkName, [
      (workspace) => getWorkspace(sam, workspace),
      (workspace) => renameWorkspace(sam, workspace, { name: "Mine" }),
      // An invalid request must not reveal more than a valid one.
      (workspace) => renameWorkspace(sam, workspace, { name: "" }),
      (workspace) => deleteWorkspace(sam, workspace, { name: "Dana's" }),
      (workspace) => deleteWorkspace(sam, workspace, { name: "" }),
    ]);

    expect((await getWorkspace(dana, linkName)).name).toBe("Dana's");
    expect(await listWorkspaces(sam)).toMatchObject([{ name: "Sam's" }]);
  },
);

test.concurrent(
  "deleting a Workspace removes everything in it and frees its link name",
  async () => {
    const { owner, linkName } = await newWorkspace("Acme Studio");
    const sam = await newMember(owner, linkName, "admin");
    const guest = await newUser();
    await invite(owner, linkName, { email: guest.email, role: "admin" });
    const [{ id }] = await listOwnInvitations(guest);
    const other = newLinkName();
    await createWorkspace(sam, { name: "Sam's", linkName: other });

    await deleteWorkspace(owner, linkName, { name: " Acme Studio " });

    await expect(getWorkspace(owner, linkName)).rejects.toMatchObject({
      reason: "not found",
    });
    expect(await listWorkspaces(sam)).toMatchObject([{ linkName: other }]);
    expect(await listOwnInvitations(guest)).toEqual([]);
    await expect(acceptInvitation(guest, id)).rejects.toMatchObject({
      reason: "not found",
    });
    await createWorkspace(guest, { name: "New", linkName });
    expect(await listMembers(guest, linkName)).toHaveLength(1);
  },
);

test.concurrent(
  "only an Owner can delete a Workspace, after typing its name",
  async () => {
    const { owner, linkName } = await newWorkspace("Acme Studio");
    for (const role of ["admin", "contributor"] as const) {
      const caller = await newMember(owner, linkName, role);
      await expect(
        deleteWorkspace(caller, linkName, { name: "Acme Studio" }),
      ).rejects.toMatchObject({ reason: "not allowed" });
    }
    for (const name of ["acme studio", "Acme", "", undefined]) {
      await expect(
        deleteWorkspace(owner, linkName, { name }),
      ).rejects.toMatchObject({ reason: "invalid" });
    }
    expect(await listMembers(owner, linkName)).toHaveLength(3);
  },
);
