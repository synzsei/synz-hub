# 32: Send real email

Status: ready-for-human
Slice: 8 Finishing
Blocked by: 08
Spec: [spec.md](../spec.md)

Must be done before inviting anyone. It can happen any time after ticket 08.

## Done when

- [x] A Resend account exists and a domain the User owns is verified
- [ ] Production sends verification, password reset and Invitation emails from that domain
- [ ] All three arrive in a Gmail inbox, not in spam
- [ ] Failed sends are visible to whoever runs the app
- [x] One Workspace or User can't use Invitations to send lots of unwanted email

## Notes

- Until a domain is verified, Resend only delivers to the address of its own account holder.

## Comments

2026-12-24: Built the limits: 30 emails with Invitations in 24 hours for each User and for each Workspace, and 3 to the same address. The numbers are in `src/lib/invitation-rules.ts`. The rest needs the Resend account and the domain. A failed send is already in Vercel's logs ("Couldn't send an Invitation"), but nobody is told until ticket 31.

2026-12-24: The User chose deyv.codes, which is verified in Resend, and `RESEND_API_KEY` and `EMAIL_FROM` are set for the live site. The User signed up there and the verification email was delivered. Still to try: a password reset and an Invitation, and whether all three land in the inbox. Failed sends are reported to Sentry since 31.
