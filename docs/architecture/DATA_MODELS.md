# Data models

This document summarizes the canonical data artifacts in skill-orchestrator. TypeScript definitions live in `packages/core/src/models/`, Zod validators in `*.zod.ts`, and JSON Schema drafts in `*.schema.json` for external tooling.

## 1. Skill manifest (`skill.json`)

**Purpose:** Describe a `.skill` package (entrypoints, permissions, compatibility, dependencies).

**Key fields**

| Field | Rule (summary) |
|-------|------------------|
| `name` | `^(?!-)[a-z0-9-]{1,214}(?<!-)$` |
| `version` | Strict semver; cannot be `0.0.0` |
| `description` | 10–280 chars; must not equal `name` |
| `author.name` | Required human-readable author |
| `license` | SPDX string or `UNLICENSED` |
| `category` | Controlled vocabulary + extensible string fallback |
| `dependencies` | Max 50 unique names; semver ranges validated at resolve time |
| `permissions` | Max 20 unique `resource:action` scopes with human reasons |

**Valid example**

```json
{
  "name": "git-commit-helper",
  "version": "1.0.0",
  "description": "Suggests conventional commits from staged diffs for faster reviews.",
  "author": { "name": "Example Org", "email": "skills@example.com" },
  "license": "Apache-2.0",
  "category": "developer-tools",
  "dependencies": [{ "name": "diff-parser", "version": "^2.0.0" }],
  "permissions": [
    { "scope": "fs:read", "reason": "Read staged files to build prompts", "required": true }
  ]
}
```

**Invalid examples**

- `version: "1.0"` (not strict semver)
- `description: "short"` (length \< 10)
- Duplicate `dependencies[].name` entries
- `permissions[].scope` failing `resource:action` pattern

## 2. Local registry (SQLite)

**Location:** `~/.skill-orchestrator/registry.db` (overridable via config).

**Tables**

| Table | Purpose |
|-------|---------|
| `skills` | One row per installed skill (name unique) |
| `installations` | Append-only audit log of lifecycle transitions |
| `usage_logs` | High-volume invocation telemetry |
| `search_cache` | Cached remote search JSON with expiry |
| `schema_migrations` | Applied migration versions + checksums |

**Indexes**

- `skills(name)`, `skills(category)`, `skills(status)`, `skills(enabled)`, `skills(install_target)`
- `installations(skill_id)`, `usage_logs(skill_id, created_at)`
- `search_cache(expires_at)`

**Migrations**

- `packages/core/migrations/001_initial_schema.sql`
- `packages/core/migrations/002_add_install_target.sql`
- Additional migrations must be additive-only.

## 3. Remote registry index & cache

**Search page:** `RemoteSearchResult` — query, items (`RemoteSkillEntry[]`), paging metadata, timestamps.

**Rich metadata:** `CachedSkillMetadata` — versions[], manifest JSON, changelog map, optional README, media URLs.

**TTL**

| Cache kind | TTL |
|------------|-----|
| Search | 24h (`CACHE_TTL_MS.SEARCH_RESULTS`) |
| Metadata | 7d (`CACHE_TTL_MS.SKILL_METADATA`) |
| Name index | 1h (`CACHE_TTL_MS.REGISTRY_INDEX`) |

**Offline fallback**

1. Serve SQLite `search_cache` if not expired.
2. Else return `OFFLINE_FALLBACK_RESULT` (empty shell) while logging a warning.
3. Always allow querying installed skills locally without network.

## 4. Configuration

**Tiers (later wins)**

1. `~/.skill-orchestrator/config.json` → `GlobalConfig`
2. `./.skill-orchestrator.json` → `WorkspaceConfig` (cannot set secrets)
3. `SKILL_ORCHESTRATOR_*` env vars → `EnvVarOverrides`

**Resolved shape:** `ResolvedConfig` — fully materialized registry, logging, telemetry, storage paths, concurrency.

**Example global file**

```json
{
  "registry": { "url": "https://registry.skill-orchestrator.dev" },
  "log": { "level": "info", "json": true },
  "update": { "enabled": true, "intervalHours": 24, "autoInstall": false, "autoInstallRange": "patch" }
}
```

**Example workspace file**

```json
{
  "skills": ["git-commit-helper"],
  "disabled": ["experimental-bot"],
  "env": { "ORCHESTRATOR_MODEL": "gpt-4.1" }
}
```

---

Implementation references: `configuration.ts`, `configuration.zod.ts`, `configuration.schema.json`, `local-registry.ts`, `remote-registry.ts`, `remote-registry.zod.ts`, `skill-manifest.ts`, `skill-manifest.zod.ts`, `skill-manifest.schema.json`.
