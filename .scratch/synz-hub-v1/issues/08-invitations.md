# 08: Invite people

Status: resolved
Slice: 2 Workspaces
Blocked by: 07
Spec: [spec.md](../spec.md)

## Done when

- [x] Admins and Owners can invite someone by email with a Role; only Owners can invite an Owner
- [x] Pending Invitations are listed and can be resent or canceled
- [x] The link works for someone new and for an existing User, and brings them back after signing up or verifying
- [x] Only a User whose verified email matches can accept
- [x] Expired, canceled and already used Invitations each show a clear message
- [x] Invitations expire after 7 days
- [x] Accepting twice never creates two Members
- [x] A Playwright test covers inviting and accepting

## Notes

- Better Auth's default expiry is 48 hours, so set it explicitly.
- Its accept step has no "already a Member" check, so make sure the database refuses a duplicate User and Workspace pair.

## Comments

2026-12-24: Built.
- The link is `/invitation/<id>`. Signed out, it asks for the invited email without naming the Workspace. After signing up, verifying or using Google, people come back to it.
- Someone without a Workspace who has an open Invitation sees it on the home page, so losing the email doesn't stop them.
- Resending keeps the same link and restarts the 7 days. Inviting an email that's already invited is refused, with the advice to resend or cancel. To change the Role, cancel and invite again.
- Only Admins and Owners see pending Invitations, and only an Owner can resend or cancel one for an Owner.
- If the email can't be sent, the Invitation is still saved and the page says so. That's the case on the live site until ticket 32.
- Nothing limits how many Invitations one Workspace can send. Look at that in ticket 32, before the live site sends real email.
