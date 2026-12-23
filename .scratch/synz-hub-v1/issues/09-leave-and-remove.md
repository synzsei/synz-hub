# 09: Leave, remove and return

Status: ready-for-agent
Slice: 2 Workspaces
Blocked by: 08
Spec: [spec.md](../spec.md)

## Done when

- [ ] Any Member can leave; Admins can remove Contributors and Admins; Owners can remove anyone
- [ ] The only Owner can't leave or be removed, and is told how to hand over
- [ ] A removed Member loses access on their next request, even in a page that is already open
- [ ] Inviting a Former Member back restores the same identity, with the Role on the new Invitation

## Notes

- Better Auth deletes the member row and creates a new one on return. Identify a Member by User plus Workspace.
- Unassigning Tasks is added in ticket 15, once Tasks can have an Assignee.
