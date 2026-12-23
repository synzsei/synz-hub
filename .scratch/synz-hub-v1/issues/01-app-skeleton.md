# 01: Set up the app, repository and checks

Status: ready-for-agent
Slice: 1 Foundation
Blocked by: None
Spec: [spec.md](../spec.md)

Create the Next.js app with TypeScript, Tailwind CSS and shadcn/ui, a git repository, a private GitHub repo, and checks that run on every pull request.

## Done when

- [ ] The app starts locally and shows a placeholder home page
- [ ] Type checks, linting and Vitest each run with one command
- [ ] GitHub Actions runs all three on every pull request
- [ ] `.env.example` lists every variable by name, with no values; real `.env` files are ignored by git
- [ ] A README explains how to start the app

## Notes

- Existing files (`CLAUDE.md`, `GLOSSARY.md`, `docs/`, `.scratch/`) stay in place and are committed.
