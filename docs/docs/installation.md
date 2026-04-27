# Installation

## Requirements

- Node.js **20.x** or **22.x** (recommended for `better-sqlite3` prebuilds)
- npm 10+

## From source

```bash
git clone https://github.com/your-org/skill-orchestrator.git
cd skill-orchestrator
npm ci
npm run build
```

The CLI binary is emitted to `packages/cli/dist/index.js` and exposed as `skill-orchestrator` when the package is linked or published.

## Smoke test

```bash
node packages/cli/dist/index.js help topics
```

## Native toolchain

If prebuilt SQLite bindings are unavailable for your Node version, install the platform compiler toolchain (Xcode CLT, `build-essential`, or MSVC Build Tools) and re-run `npm install`.
