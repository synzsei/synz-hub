# 01: Set up the app, repository and checks

Status: resolved
Slice: 1 Foundation
Blocked by: None
Spec: [spec.md](../spec.md)

Create the Next.js app with TypeScript, Tailwind CSS and shadcn/ui, a git repository, a private GitHub repo, and checks that run on every pull request.

## Done when

- [x] The app starts locally and shows a placeholder home page
- [x] Type checks, linting and Vitest each run with one command
- [x] GitHub Actions runs all three on every pull request
- [x] `.env.example` lists every variable by name, with no values; real `.env` files are ignored by git
- [x] A README explains how to start the app

## Notes

- Existing files (`CLAUDE.md`, `GLOSSARY.md`, `docs/`, `.scratch/`) stay in place and are committed.

## Comments

2026-12-23: Done in https://github.com/synzsei/synz-hub/pull/1. The planning docs were committed straight to `main`; the app is in the pull request. ESLint plugins bundled with Next.js don't list ESLint 10 as supported yet, which shows a warning on install, but linting works.
