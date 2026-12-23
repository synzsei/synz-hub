# 07: Members and Roles

Status: ready-for-agent
Slice: 2 Workspaces
Blocked by: 06
Spec: [spec.md](../spec.md)

Add the permissions module and a Members page.

## Done when

- [ ] One module holds the full permissions table from the spec, and both the UI and the data layer use it
- [ ] The Members page lists every Member with their Role
- [ ] Admins can change the Roles of Contributors and Admins; only Owners can make or change an Owner
- [ ] The last Owner can't be demoted, even by two requests at the same time
- [ ] Any Role other than Owner, Admin or Contributor is refused
- [ ] The browser can't call Better Auth's own endpoints that change Workspaces, Members or Invitations
- [ ] Tests cover every row of the permissions table for every Role

## Notes

- Better Auth's organization plugin always accepts its own default roles, and checks for the last Owner outside a transaction. Our code has to cover both.
- Confirm in the Better Auth docs how to block its endpoints over HTTP while still calling them on the server.
