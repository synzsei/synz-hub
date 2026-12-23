// Shared by the server, which enforces it, and the pages, which hide what a
// Member can't do.

export const roles = ["owner", "admin", "contributor"] as const;
export type Role = (typeof roles)[number];

export const roleNames: Record<Role, string> = {
  owner: "Owner",
  admin: "Admin",
  contributor: "Contributor",
};

/** For use in a sentence, such as "Sam is now an Admin." */
export const aRole: Record<Role, string> = {
  owner: "an Owner",
  admin: "an Admin",
  contributor: "a Contributor",
};

const everyone: readonly Role[] = roles;
const adminsAndOwners: readonly Role[] = ["owner", "admin"];
const owners: readonly Role[] = ["owner"];

/** The permissions table from the spec: who can do what in a Workspace. */
const permissions = {
  /** Create, edit and archive Projects, including Statuses. */
  "edit projects": everyone,
  /** Create, edit, move, trash and restore Tasks. */
  "edit tasks": everyone,
  /** Write Comments; edit and delete their own. */
  "write comments": everyone,
  "delete others' comments": adminsAndOwners,
  /** Trash or restore Projects, empty the Trash. */
  "trash projects": adminsAndOwners,
  /** Invite and remove Contributors and Admins, change their Roles. */
  "manage members": adminsAndOwners,
  "rename workspace": adminsAndOwners,
  /** Make someone an Owner, or change or remove one. */
  "manage owners": owners,
  "delete workspace": owners,
} as const;

export type Action = keyof typeof permissions;

export function can(role: Role, action: Action): boolean {
  return permissions[action].includes(role);
}

/**
 * The Roles a Member with this Role can give to someone. They are also the
 * Roles of the Members they can change or remove.
 */
export function manageableRoles(role: Role): Role[] {
  return roles.filter((managed) =>
    can(role, managed === "owner" ? "manage owners" : "manage members"),
  );
}
