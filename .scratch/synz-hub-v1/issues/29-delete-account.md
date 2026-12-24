# 29: Delete an account

Status: resolved
Slice: 8 Finishing
Blocked by: 23, 28
Spec: [spec.md](../spec.md)

## Done when

- [x] A User can delete their account after confirming who they are, including Users who only use Google
- [x] The only Owner of any Workspace is stopped, with a list of those Workspaces
- [x] Name, email, picture, sessions and pending Invitations to that email are erased
- [x] Comments, Activity Entries and Mentions show "Deleted User"
- [x] Their Tasks become unassigned, finished ones included
- [x] Signing up again with the same email creates an unrelated User
- [x] A test checks that no table still holds their name or email

## Notes

- Text other people typed by hand, such as a name in a Comment, is not changed.

## Comments

2026-12-24: Built. Someone with a password enters it. Someone who only uses Google signs in with Google again and has 10 minutes to press the button, which names the account's email in case they picked another Google account. Unassigning their Tasks adds no Activity Entries, because nobody in the Workspace did it.
