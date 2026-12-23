# 10: Delete a Workspace

Status: ready-for-agent
Slice: 2 Workspaces
Blocked by: 07
Spec: [spec.md](../spec.md)

## Done when

- [ ] Only an Owner can delete a Workspace, after typing its name
- [ ] The page says clearly that this is permanent and skips the Trash
- [ ] Everything in the Workspace is gone afterwards, including pending Invitations
- [ ] Members with the Workspace open are sent to another of their Workspaces, or asked to create one

## Notes

- Later tables must be deleted with their Workspace. Add a test that fails if a Workspace table is left out.
