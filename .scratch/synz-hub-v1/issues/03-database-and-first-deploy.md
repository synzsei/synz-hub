# 03: Database, migrations and first deploy

Status: ready-for-agent
Slice: 1 Foundation
Blocked by: 01, 02
Spec: [spec.md](../spec.md)

Connect Drizzle to Neon and get a live site whose health page proves it can reach the database.

## Done when

- [ ] Migrations are generated from the schema and committed
- [ ] A production deploy runs migrations before going live; a failed migration stops the deploy
- [ ] Vercel previews and local development use the `development` branch and never touch `production`
- [ ] A seed command fills `development` with fake data, and refuses to run against `production`
- [ ] Each test run in GitHub Actions gets its own Neon branch, deleted afterwards even if tests fail
- [ ] The live site's health page reports that the database is reachable

## Notes

- There is no local database, so tests run on a developer's machine also need a Neon branch.
- Later tickets extend the seed data as they add tables.
- The Neon project is in Singapore, so set Vercel to run the server code there too.
