# Getting started

## 1. Search the public ecosystem

```bash
npx skill-orchestrator search "commit message"
```

The CLI fans out to GitHub, npm, and PyPI sources, then ranks a capped result set.

## 2. Detect local platforms

```bash
npx skill-orchestrator platforms
```

Heuristics look for `~/.claude`, `.vscode`, `.cursorrules`, `.windsurfrules`, `.replit`, and export directories.

## 3. Install into an adapter target

```bash
npx skill-orchestrator install my-skill --adapter claude-code -m ./skill.json -s ./SKILL.md
```

## 4. Validate a chain

```bash
npx skill-orchestrator chain "ingest,normalize,report"
```

The command ensures each skill exists in the SQLite registry before you wire automation.
