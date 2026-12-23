# Synz Hub

A project management app where small teams organise their work into Projects and track each Task from start to finish.

## Start the app

You need Node.js 24.15 or later and [pnpm](https://pnpm.io/installation).

Copy `.env.example` to `.env` and set `DATABASE_URL` to the connection string of the Neon `development` branch. Then:

```bash
pnpm install
pnpm db:migrate
pnpm dev
```

Open http://localhost:3000. http://localhost:3000/api/health shows whether the database is reachable.

## Checks

| Command | What it does |
|---|---|
| `pnpm typecheck` | Checks types |
| `pnpm lint` | Checks code style; warnings count as failures |
| `pnpm test` | Runs the tests once |
| `pnpm test:watch` | Runs the tests again as you edit |

GitHub Actions runs the first three on every pull request.

`pnpm test` needs `DATABASE_URL`. It creates temporary databases on that Neon branch and deletes them afterwards, so your development data isn't touched. On GitHub, each run gets its own Neon branch.

## Changing the database

1. Edit `src/server/db/schema.ts`.
2. Run `pnpm db:generate` and commit the new file in `drizzle/`.
3. Run `pnpm db:migrate` to apply it to `development`.

Production is migrated by Vercel when a change reaches `main`: it builds, then migrates, then goes live. If either step fails, the old version stays up. That old version runs against the new tables for a moment, so avoid removing or renaming a column in the same change that stops using it.

`pnpm db:seed` fills `development` with fake data. Migrating and seeding both refuse to run on the wrong database.

## Where things are

- [GLOSSARY.md](GLOSSARY.md): what our terms mean
- [docs/adr/](docs/adr/): decisions and why we made them
- [Spec](.scratch/synz-hub-v1/spec.md) and [tickets](.scratch/synz-hub-v1/issues/): what we're building
