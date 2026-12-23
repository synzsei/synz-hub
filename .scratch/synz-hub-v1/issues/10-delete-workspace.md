# 10: Delete a Workspace

Status: resolved
Slice: 2 Workspaces
Blocked by: 07
Spec: [spec.md](../spec.md)

## Done when

- [x] Only an Owner can delete a Workspace, after typing its name
- [x] The page says clearly that this is permanent and skips the Trash
- [x] Everything in the Workspace is gone afterwards, including pending Invitations
- [x] Members with the Workspace open are sent to another of their Workspaces, or asked to create one

## Notes

- Later tables must be deleted with their Workspace. Add a test that fails if a Workspace table is left out.

## Comments

2026-12-24: Built.
- Deleting the Workspace's row deletes the rest through "on delete cascade". A test follows those links in the database and fails if a new table isn't reached, unless it's listed as holding nothing of a Workspace's.
- Someone who has the Workspace open is sent home on their next click, which leads to another Workspace or to creating one. The same now happens to a Member who was removed. Ticket 20's refresh will do it without a click.
- Opening the address of a deleted Workspace afresh says "Page not found", like any Workspace that doesn't exist.
