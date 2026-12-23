# 04: Sign up and sign in with email

Status: ready-for-agent
Slice: 1 Foundation
Blocked by: 03
Spec: [spec.md](../spec.md)

Self-hosted Better Auth with email and password, including verification and password reset.

## Done when

- [ ] The seed command adds fake Users to `development` (the first tables worth seeding)
- [ ] A new User can sign up, verify their email, sign in and sign out
- [ ] An unverified User can't get past a "check your email" page, and can ask for another email
- [ ] A User can reset a forgotten password
- [ ] Signed-out visitors are sent to sign-in, then back to the page they wanted
- [ ] Emails are printed outside production; production sends through Resend, and fails with a clear message if it isn't configured
- [ ] A Playwright test covers signing up

## Notes

- See ADR-0001. Production must never print emails, because they contain sign-in links.
