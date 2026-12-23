// Shared by the server and the forms, so they always agree.

export const roles = ["owner", "admin", "contributor"] as const;
export type Role = (typeof roles)[number];

/** Ticket 07 moves this into the permissions module. */
export function canRenameWorkspace(role: Role): boolean {
  return role === "owner" || role === "admin";
}

export const WORKSPACE_NAME_MAX_LENGTH = 60;
export const LINK_NAME_MIN_LENGTH = 2;
export const LINK_NAME_MAX_LENGTH = 40;

/**
 * Link names that would clash with the app's own pages. A link name can never
 * change, so this includes addresses the app is likely to need later.
 */
const RESERVED_LINK_NAMES = new Set([
  // In use. A test checks that every page is here.
  "account",
  "api",
  "check-email",
  "forgot-password",
  "new-workspace",
  "reset-password",
  "sign-in",
  "sign-up",
  "verify-email",
  // Kept free.
  "about",
  "admin",
  "app",
  "assets",
  "blog",
  "contact",
  "docs",
  "help",
  "home",
  "inbox",
  "invitation",
  "invitations",
  "invite",
  "join",
  "legal",
  "login",
  "logout",
  "my-tasks",
  "new",
  "notifications",
  "pricing",
  "privacy",
  "projects",
  "public",
  "search",
  "security",
  "settings",
  "sign-out",
  "static",
  "status",
  "support",
  "synz",
  "synz-hub",
  "tasks",
  "terms",
  "trash",
  "users",
  "workspace",
  "workspaces",
  "www",
]);

/** What's wrong with a Workspace's display name, or null if it's fine. */
export function workspaceNameProblem(name: string): string | null {
  // Some characters take up no space, so look for one that can be seen.
  if (!/[\p{L}\p{N}\p{P}\p{S}]/u.test(name)) return "Enter a name for the Workspace.";
  if (name.trim().length > WORKSPACE_NAME_MAX_LENGTH) {
    return `Use at most ${WORKSPACE_NAME_MAX_LENGTH} characters for the name.`;
  }
  if (/\p{Cc}/u.test(name)) return "The name contains invalid characters.";
  return null;
}

/** Whether a link name could exist at all, reserved or not. */
export function isLinkName(value: string): boolean {
  return (
    value.length >= LINK_NAME_MIN_LENGTH &&
    value.length <= LINK_NAME_MAX_LENGTH &&
    /^[a-z0-9]+(-[a-z0-9]+)*$/.test(value)
  );
}

/** What's wrong with a link name, or null if it's fine. It may still be taken. */
export function linkNameProblem(linkName: string): string | null {
  if (
    linkName.length < LINK_NAME_MIN_LENGTH ||
    linkName.length > LINK_NAME_MAX_LENGTH
  ) {
    return `Use ${LINK_NAME_MIN_LENGTH}–${LINK_NAME_MAX_LENGTH} characters for the link name.`;
  }
  if (!isLinkName(linkName)) {
    return "Use only lowercase letters, numbers and single hyphens for the link name, such as acme-studio.";
  }
  if (RESERVED_LINK_NAMES.has(linkName)) {
    return "That link name is reserved. Try another.";
  }
  return null;
}

/** A link name based on a display name. Empty if nothing in it can be used. */
export function suggestLinkName(name: string): string {
  return name
    .normalize("NFKD")
    .replace(/[\p{M}'’]/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .slice(0, LINK_NAME_MAX_LENGTH)
    .replace(/^-|-$/g, "");
}
