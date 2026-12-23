# 32: Send real email

Status: ready-for-human
Slice: 8 Finishing
Blocked by: 08
Spec: [spec.md](../spec.md)

Must be done before inviting anyone. It can happen any time after ticket 08.

## Done when

- [ ] A Resend account exists and a domain the User owns is verified
- [ ] Production sends verification, password reset and Invitation emails from that domain
- [ ] All three arrive in a Gmail inbox, not in spam
- [ ] Failed sends are visible to whoever runs the app
- [ ] One Workspace or User can't use Invitations to send lots of unwanted email

## Notes

- Until a domain is verified, Resend only delivers to the address of its own account holder.
