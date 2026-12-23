# 06: Create and switch Workspaces

Status: resolved
Slice: 2 Workspaces
Blocked by: 04
Spec: [spec.md](../spec.md)

The first use of the data layer. It sets the pattern every later ticket follows.

## Done when

- [x] A new User with no Invitation is asked to name their first Workspace and becomes its Owner
- [x] Any User can create more Workspaces and switch between them
- [x] Each Workspace has a unique link name, fixed once created; its display name can be changed by an Admin or Owner
- [x] Opening a Workspace you don't belong to looks the same as one that doesn't exist
- [x] Every data layer function takes a User and a Workspace and checks membership before querying
- [x] A lint rule stops code outside the data layer from importing the database client, except the Better Auth setup
- [x] Tests call each function from another Workspace and are refused

## Notes

- See ADR-0002.
- Link names that would clash with the app's own pages, such as `api` or `sign-in`, are refused.

## Comments

2026-12-23: Built.
- The pattern for later tickets: functions live in `src/server/data/`, take the signed-in User and a link name, and call `requireMember` first. Route Handlers wrap them in `answer`, which turns refusals into responses. Pages use `openWorkspace`.
- Creating and renaming write to Better Auth's tables directly instead of calling Better Auth. The spec first said otherwise and has been updated. Better Auth saves a new Workspace and its Owner separately, so a failure in between would leave a Workspace nobody owns. Tickets 07 and 09 need shared transactions for the same reason.
- The browser is already refused all of Better Auth's own Workspace, Member and Invitation endpoints, because they would skip the link name rules. That covers one item of ticket 07.
- The database refuses a second Member for the same User and Workspace, which ticket 08 needs.
- Forms send changes with `useChange`, which goes through TanStack Query.
- Until ticket 08 there are no Invitations, so every User without a Workspace is asked to name one. Ticket 08 has to skip that for someone with an Invitation.
