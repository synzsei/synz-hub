# 08: Invite people

Status: ready-for-agent
Slice: 2 Workspaces
Blocked by: 07
Spec: [spec.md](../spec.md)

## Done when

- [ ] Admins and Owners can invite someone by email with a Role; only Owners can invite an Owner
- [ ] Pending Invitations are listed and can be resent or canceled
- [ ] The link works for someone new and for an existing User, and brings them back after signing up or verifying
- [ ] Only a User whose verified email matches can accept
- [ ] Expired, canceled and already used Invitations each show a clear message
- [ ] Invitations expire after 7 days
- [ ] Accepting twice never creates two Members
- [ ] A Playwright test covers inviting and accepting

## Notes

- Better Auth's default expiry is 48 hours, so set it explicitly.
- Its accept step has no "already a Member" check, so make sure the database refuses a duplicate User and Workspace pair.
