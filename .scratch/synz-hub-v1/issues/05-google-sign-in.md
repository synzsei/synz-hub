# 05: Sign in with Google

Status: ready-for-human
Slice: 1 Foundation
Blocked by: 04
Spec: [spec.md](../spec.md)

## Done when

- [ ] A User can sign up and sign in with Google
- [x] Someone who used email first, then Google with the same verified email, ends up with one User
- [x] Google can't be used to take over a User whose email was never verified
- [x] Canceling at Google returns to sign-in with a clear message

## Notes

- Google sign-in may not work on Vercel previews, whose addresses change. Email sign-in covers those.

## Comments

2026-12-23: Built. To finish, sign in with a real Google account locally and on the live site.
- Signing in with Google replaces a sign-up whose email was never verified, as signing up again does. Otherwise a stranger could keep you out by signing up with your email first, or get in with their password later.
- An email Google hasn't verified is refused, even for a new User. It could otherwise wait for the email's real owner to verify it, then get in.
- The Google button is hidden where the Google keys aren't set, such as Vercel previews.
- Tests use a stand-in for Google. Google was checked to accept the localhost credentials and redirect address, but only a real sign-in proves the secret, and the live site's settings, are right.
