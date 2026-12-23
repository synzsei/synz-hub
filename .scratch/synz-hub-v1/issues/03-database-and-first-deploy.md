# 03: Database, migrations and first deploy

Status: ready-for-agent
Slice: 1 Foundation
Blocked by: 01, 02
Spec: [spec.md](../spec.md)

Connect Drizzle to Neon and get a live site whose health page proves it can reach the database.

## Done when

- [x] Migrations are generated from the schema and committed
- [x] A production deploy runs migrations before going live; a failed migration stops the deploy
- [ ] Vercel previews and local development use the `development` branch and never touch `production`
- [x] A seed command fills `development` with fake data, and refuses to run against `production`
- [x] Each test run in GitHub Actions gets its own Neon branch, deleted afterwards even if tests fail
- [x] The live site's health page reports that the database is reachable

## Notes

- There is no local database, so tests run on a developer's machine also need a Neon branch.
- Later tickets extend the seed data as they add tables.
- The Neon project is in Singapore, so set Vercel to run the server code there too.

## Comments

2026-12-23: Built in https://github.com/synzsei/synz-hub/pull/2.
- The seed command refuses production, but has nothing to add until ticket 04 creates the first tables with Users.
- Merged. The production migration ran, and https://synz-hub.vercel.app/api/health reports the database as reachable.
- Still needed: `DATABASE_URL` for Vercel previews, pointing at `development`.
