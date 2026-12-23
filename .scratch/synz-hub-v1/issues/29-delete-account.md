# 29: Delete an account

Status: ready-for-agent
Slice: 8 Finishing
Blocked by: 23, 28
Spec: [spec.md](../spec.md)

## Done when

- [ ] A User can delete their account after confirming who they are, including Users who only use Google
- [ ] The only Owner of any Workspace is stopped, with a list of those Workspaces
- [ ] Name, email, picture, sessions and pending Invitations to that email are erased
- [ ] Comments, Activity Entries and Mentions show "Deleted User"
- [ ] Their Tasks become unassigned, finished ones included
- [ ] Signing up again with the same email creates an unrelated User
- [ ] A test checks that no table still holds their name or email

## Notes

- Text other people typed by hand, such as a name in a Comment, is not changed.
