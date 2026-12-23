# 04: Sign up and sign in with email

Status: resolved
Slice: 1 Foundation
Blocked by: 03
Spec: [spec.md](../spec.md)

Self-hosted Better Auth with email and password, including verification and password reset.

## Done when

- [x] The seed command adds fake Users to `development` (the first tables worth seeding)
- [x] A new User can sign up, verify their email, sign in and sign out
- [x] An unverified User can't get past a "check your email" page, and can ask for another email
- [x] A User can reset a forgotten password
- [x] Signed-out visitors are sent to sign-in, then back to the page they wanted
- [x] Emails are printed outside production; production sends through Resend, and fails with a clear message if it isn't configured
- [x] A Playwright test covers signing up

## Notes

- See ADR-0001. Production must never print emails, because they contain sign-in links.

## Comments

2026-12-23: Done.
- Signing up again with an unverified email replaces the earlier sign-up and breaks its link. Otherwise someone could sign up with another person's email first, and keep their own password on the account once it was verified.
- Signing up with an email that already has an account looks the same on screen, and emails its owner instead.
- Resetting a password signs that User out everywhere.
- Until ticket 32 sets up Resend, production refuses sign-ups and password resets with a clear message.
- The home page is a placeholder until ticket 06.
