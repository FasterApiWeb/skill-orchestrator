# Contributing

Thank you for helping improve skill-orchestrator. This document describes how to work in this repository effectively.

## Prerequisites

- Node.js 20.x or 22.x is recommended (prebuilt `better-sqlite3` binaries are published for these lines).
- npm 10+.

## Setup

```bash
npm ci
npm run build
```

## Workflow

1. Create a branch from `main`.
2. Make focused changes; match existing style and keep diffs small.
3. Run `npm run lint`, `npm test`, and `npm run build` before opening a PR.
4. Use [Conventional Commits](https://www.conventionalcommits.org/) so `semantic-release` can version releases.

## Project layout

- `packages/core` — platform-agnostic domain logic, Zod validation, SQLite registry.
- `packages/cli` — Commander.js front-end, bundled with esbuild.
- `docs/` — MkDocs site source.
- `e2e/` — Playwright smoke tests.

## Security

Please review `SECURITY.md` before reporting vulnerabilities.
