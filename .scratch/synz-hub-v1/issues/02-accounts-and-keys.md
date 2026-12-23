# 02: Create accounts and keys

Status: resolved
Slice: 1 Foundation
Blocked by: 01
Spec: [spec.md](../spec.md)

Only the User can do most of this. An agent can guide them, and can create the Neon project and branches if asked.

## Done when

- [x] A Neon project exists with `production` and `development` branches
- [x] Vercel is connected to the GitHub repo and deploys from the main branch
- [x] Google sign-in credentials exist for localhost and the production address
- [x] Production variables are in Vercel; development variables are in the local `.env` file
- [x] GitHub Actions can create and delete Neon branches

## Notes

- Keys and passwords are entered by the User, never pasted into chat or committed.
- Resend and a domain are not needed yet; see ticket 32.

## Comments

2026-12-23: Created the Neon project `synz-hub` (`gentle-bonus-68577728`) in Singapore, on the free plan, with `production` as the default branch and `development` branched from it. Both are empty.

2026-12-23: The rest is done. The live site is https://synz-hub.vercel.app. The first pull request run on GitHub created its own Neon branch, so that key works. The Google credentials and production variables were entered but are first tested in tickets 03 and 05.
