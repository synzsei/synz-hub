# 09: Leave, remove and return

Status: resolved
Slice: 2 Workspaces
Blocked by: 08
Spec: [spec.md](../spec.md)

## Done when

- [x] Any Member can leave; Admins can remove Contributors and Admins; Owners can remove anyone
- [x] The only Owner can't leave or be removed, and is told how to hand over
- [x] A removed Member loses access on their next request, even in a page that is already open
- [x] Inviting a Former Member back restores the same identity, with the Role on the new Invitation

## Notes

- Better Auth deletes the member row and creates a new one on return. Identify a Member by User plus Workspace.
- Unassigning Tasks is added in ticket 15, once Tasks can have an Assignee.

## Comments

2026-12-24: Built.
- `removeMember` does both: someone removing themselves is leaving, which every Role may do. It goes through `changeMembership`, so ticket 15 can unassign Tasks in the same transaction.
- Both ask for confirmation first. Ticket 15 adds how many Tasks will be unassigned to that question, and ticket 14 decides where names of Former Members come from.
- Pending Invitations sent by someone who leaves still work.
