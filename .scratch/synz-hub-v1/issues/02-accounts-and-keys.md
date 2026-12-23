# 02: Create accounts and keys

Status: ready-for-human
Slice: 1 Foundation
Blocked by: 01
Spec: [spec.md](../spec.md)

Only the User can do most of this. An agent can guide them, and can create the Neon project and branches if asked.

## Done when

- [x] A Neon project exists with `production` and `development` branches
- [ ] Vercel is connected to the GitHub repo and deploys from the main branch
- [ ] Google sign-in credentials exist for localhost and the production address
- [ ] Production variables are in Vercel; development variables are in the local `.env` file
- [ ] GitHub Actions can create and delete Neon branches

## Notes

- Keys and passwords are entered by the User, never pasted into chat or committed.
- Resend and a domain are not needed yet; see ticket 32.

## Comments

2026-12-23: Created the Neon project `synz-hub` (`gentle-bonus-68577728`) in Singapore, on the free plan, with `production` as the default branch and `development` branched from it. Both are empty. The other items are still open.
