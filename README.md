# Synz Hub

A project management app where small teams organise their work into Projects and track each Task from start to finish.

## Start the app

You need Node.js 24.15 or later and [pnpm](https://pnpm.io/installation).

```bash
pnpm install
pnpm dev
```

Then open http://localhost:3000.

No environment variables are needed yet. When they are, copy `.env.example` to `.env` and fill it in.

## Checks

| Command | What it does |
|---|---|
| `pnpm typecheck` | Checks types |
| `pnpm lint` | Checks code style; warnings count as failures |
| `pnpm test` | Runs the tests once |
| `pnpm test:watch` | Runs the tests again as you edit |

GitHub Actions runs the first three on every pull request.

## Where things are

- [GLOSSARY.md](GLOSSARY.md): what our terms mean
- [docs/adr/](docs/adr/): decisions and why we made them
- [Spec](.scratch/synz-hub-v1/spec.md) and [tickets](.scratch/synz-hub-v1/issues/): what we're building
