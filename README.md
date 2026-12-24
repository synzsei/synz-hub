# Synz Hub

A project management app where small teams organise their work into Projects and track each Task from start to finish.

## Start the app

You need Node.js 24.15 or later and [pnpm](https://pnpm.io/installation).

Copy `.env.example` to `.env`. Set `DATABASE_URL` to the connection string of the Neon `development` branch, `BETTER_AUTH_URL` to `http://localhost:3000`, and `BETTER_AUTH_SECRET` to the output of `openssl rand -base64 32`. Then:

```bash
pnpm install
pnpm db:migrate
pnpm db:seed
pnpm dev
```

Open http://localhost:3000. http://localhost:3000/api/health shows whether the database is reachable.

## Signing in

`pnpm db:seed` adds fake Users and Workspaces. The Users' emails and shared password are in `src/server/db/seed.ts`.

You can also sign up. No email is sent outside production: the link is printed in the terminal running `pnpm dev`.

To use Google sign-in, set `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` to those of a Google OAuth client that allows the redirect address `http://localhost:3000/api/auth/callback/google`. Without them, the Google button is hidden. Vercel previews don't have them, because their addresses change and Google only accepts fixed ones.

## Checks

| Command           | What it does                                  |
| ----------------- | --------------------------------------------- |
| `pnpm typecheck`  | Checks types                                  |
| `pnpm lint`       | Checks code style; warnings count as failures |
| `pnpm test`       | Runs the tests once                           |
| `pnpm test:watch` | Runs the tests again as you edit              |
| `pnpm test:e2e`   | Builds the app and tests it in a real browser |

GitHub Actions runs all of them except `test:watch` on every pull request. The browser tests need `pnpm exec playwright install chromium` once.

Both kinds of test need `DATABASE_URL`. They create temporary databases on that Neon branch and delete them afterwards, so your development data isn't touched. On GitHub, each run gets its own Neon branch.

## Reading and writing data

All of it goes through functions in `src/server/data/`. Each takes the signed-in User and a Workspace's link name, and calls `requireMember` before anything else. Only creating a Workspace, listing your own and answering an Invitation don't, because you aren't a Member yet. What each Role can do is in `src/lib/permissions.ts`, which pages use too. Changes to who the Members are, or to their Roles, go through `changeMembership`, so that two at once can't leave a Workspace without an Owner. Each function also gets a test that calls it from another Workspace. The lint check stops other code from importing the database client ([why](docs/adr/0002-enforce-workspace-boundary-in-data-layer.md)).

A new page at the top level, such as `/pricing`, needs its name added to the reserved link names in `src/lib/workspace-rules.ts`. A test fails if you forget.

## How it looks

`src/app/globals.css` decides the colors, type, spacing, corners, shadow and motion. Anything it doesn't define, such as `bg-red-500`, has no effect. Once signed in, `/docs/components` shows every component in all its states. Add new ones there.

## Changing the database

1. Edit `src/server/db/schema.ts`.
2. Run `pnpm db:generate` and commit the new file in `drizzle/`.
3. Run `pnpm db:migrate` to apply it to `development`.

Production is migrated by Vercel when a change reaches `main`: it builds, then migrates, then goes live. If either step fails, the old version stays up. That old version runs against the new tables for a moment, so avoid removing or renaming a column in the same change that stops using it.

Migrating and seeding both refuse to run on the wrong database.

## Error reports

With `NEXT_PUBLIC_SENTRY_DSN` set, errors in the browser and on the server go to Sentry. Without it nothing is sent, so leave it empty while developing. `src/lib/error-reports.ts` decides what a report may hold: what went wrong and where in the code, but nothing that Members wrote, no emails, no sign-in details and no IP addresses.

Reports from the browser go to `/api/problems`, which passes them on to Sentry, because ad blockers stop what goes there directly.

For an error that you catch and deal with on the server, call `reportProblem` if whoever runs the app should still hear of it. Don't put anyone's data in an error's message, except between double quotes, which are emptied.

## Daily job

Vercel calls `/api/jobs/delete-old-trash` once a day, as `vercel.json` says. It deletes what has been in the Trash for 30 days. You can open that address yourself to run it early, which does no harm.

## Where things are

- [GLOSSARY.md](GLOSSARY.md): what our terms mean
- [docs/adr/](docs/adr/): decisions and why we made them
- [Spec](.scratch/synz-hub-v1/spec.md) and [tickets](.scratch/synz-hub-v1/issues/): what we're building
