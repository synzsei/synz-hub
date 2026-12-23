# 06: Create and switch Workspaces

Status: ready-for-agent
Slice: 2 Workspaces
Blocked by: 04
Spec: [spec.md](../spec.md)

The first use of the data layer. It sets the pattern every later ticket follows.

## Done when

- [ ] A new User with no Invitation is asked to name their first Workspace and becomes its Owner
- [ ] Any User can create more Workspaces and switch between them
- [ ] Each Workspace has a unique link name, fixed once created; its display name can be changed by an Admin or Owner
- [ ] Opening a Workspace you don't belong to looks the same as one that doesn't exist
- [ ] Every data layer function takes a User and a Workspace and checks membership before querying
- [ ] A lint rule stops code outside the data layer from importing the database client, except the Better Auth setup
- [ ] Tests call each function from another Workspace and are refused

## Notes

- See ADR-0002.
- Link names that would clash with the app's own pages, such as `api` or `sign-in`, are refused.
