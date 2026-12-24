# 07: Members and Roles

Status: resolved
Slice: 2 Workspaces
Blocked by: 06
Spec: [spec.md](../spec.md)

Add the permissions module and a Members page.

## Done when

- [x] One module holds the full permissions table from the spec, and both the UI and the data layer use it
- [x] The Members page lists every Member with their Role
- [x] Admins can change the Roles of Contributors and Admins; only Owners can make or change an Owner
- [x] The last Owner can't be demoted, even by two requests at the same time
- [x] Any Role other than Owner, Admin or Contributor is refused
- [x] The browser can't call Better Auth's own endpoints that change Workspaces, Members or Invitations
- [x] Tests cover every row of the permissions table for every Role

## Notes

- Better Auth's organization plugin always accepts its own default roles, and checks for the last Owner outside a transaction. Our code has to cover both.
- Confirm in the Better Auth docs how to block its endpoints over HTTP while still calling them on the server.

## Comments

2026-12-24: Built.
- `src/lib/permissions.ts` holds the table. Ask it with `can(role, action)`, or `manageableRoles(role)` for which Roles a Member can give, change or remove. Rows whose features don't exist yet are there and tested, ready for their tickets.
- Changes that depend on who the Members are go through `changeMembership`. It lets one run in a Workspace at a time and checks the caller's Role again once it's their turn. Tickets 08, 09 and 10 need it too.
- The Members page shows each Member's email to everyone in the Workspace, to tell people with the same name apart.
- Blocking Better Auth's own endpoints was done in ticket 06. The test now covers the ones for Members and Invitations by name.
- An Admin can lower their own Role, and so can an Owner if there's another one. They can't undo that themselves.
