# Contributing to Verdair

Thanks for helping. This guide is short on purpose.

## Set up

```bash
nvm use            # Node 24, from .nvmrc
npm ci
cp .env.example .env   # fill in only the keys you need; the app also runs on rule-based advice
npm run api        # terminal 1: the API on http://127.0.0.1:3001
npm run dev        # terminal 2: the app on http://localhost:5173
```

## Before you open a pull request

Run the one command that CI runs:

```bash
npm run verify     # strict type-check, oxlint, then every test
npm run coverage   # fails if coverage drops below the gate in vite.config.ts
```

See [docs/TESTING.md](docs/TESTING.md) for where tests live and how to write one.

A change is not finished while either command reports an error or a warning.

## Rules of the codebase

These come from `AGENTS.md`; the short version:

- **Every feature or fix comes with a test.** Fix a bug by writing the failing test first.
- **Small and plain.** Keep files under about 200 lines and functions under about 25. Use early returns instead of nested `if` ladders.
- **Strict types.** No `any`, no `@ts-ignore`. Check data that comes from outside the app (network, AI output) before using it.
- **Pure logic stays pure.** Calculations live in `shared/` (used by the app and the server) or `src/utils/` (app only) and never import React.
- **Accessible by default.** Use real `<button>`, `<input>`, `<nav>` and `<main>` elements, keep every control reachable by keyboard with a visible focus ring, and announce async updates with `aria-live="polite"`.
- **No secrets in the repository.** Read keys from environment variables only.
- **Comments say why**, not what. Delete commented-out code.

## Commits and pull requests

- Write commits as `type: what changed`, where type is `feat`, `fix`, `docs`, `test`, `refactor`, `perf` or `chore`. Example: `fix: stop "person" counting as a child`.
- Keep each commit and pull request about one thing.
- Describe what changed and why in the pull request, and tick the checklist in the template.
- Add a line to `CHANGELOG.md` under "Unreleased" for anything a user or developer would notice.

## Reporting problems

- Bugs and ideas: open an issue with the templates.
- Security problems: do not open a public issue. Follow `SECURITY.md`.
