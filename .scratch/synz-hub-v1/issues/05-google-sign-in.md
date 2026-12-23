# 05: Sign in with Google

Status: ready-for-agent
Slice: 1 Foundation
Blocked by: 04
Spec: [spec.md](../spec.md)

## Done when

- [ ] A User can sign up and sign in with Google
- [ ] Someone who used email first, then Google with the same verified email, ends up with one User
- [ ] Google can't be used to take over a User whose email was never verified
- [ ] Canceling at Google returns to sign-in with a clear message

## Notes

- Google sign-in may not work on Vercel previews, whose addresses change. Email sign-in covers those.
