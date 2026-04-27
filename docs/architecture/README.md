# skill-orchestrator — Data Models

## Directory Structure

```
skill-orchestrator/
├── types/
│   ├── skill-manifest.ts     # SkillManifest + sub-types + validation rules
│   ├── local-registry.ts     # SQLite row types + DDL constant + MigrationFile
│   ├── remote-registry.ts    # RemoteSkillEntry, RemoteSearchResult, CacheEnvelope + TTL constants
│   ├── configuration.ts      # GlobalConfig, WorkspaceConfig, EnvVarOverrides, ResolvedConfig
│   └── index.ts              # Barrel export
├── schemas/
│   ├── skill-manifest.schema.json    # JSON Schema for skill.json
│   ├── remote-registry.schema.json   # JSON Schema for cache/search payloads
│   └── configuration.schema.json     # JSON Schema for config.json + .skill-orchestrator.json
└── migrations/
    └── 001_initial_schema.sql        # Initial SQLite DDL (idempotent)
```

## Model Summary

### 1. Skill Manifest (`skill.json`)
| Field | Type | Required | Notes |
|---|---|---|---|
| `name` | string | ✅ | `/^(?!-)[a-z0-9-]{1,214}(?<!-)$/` |
| `version` | string | ✅ | Strict semver |
| `description` | string | ✅ | 10–280 chars |
| `author` | object | ✅ | name required; email/url optional |
| `license` | string | ✅ | SPDX or UNLICENSED |
| `category` | string | ✅ | Enum of 12 categories |
| `compatibility` | array | ➖ | Max 8, at least one field per entry |
| `dependencies` | array | ➖ | Max 50, valid semver ranges |
| `triggers` | array | ➖ | Max 10, at least one field per entry |
| `permissions` | array | ➖ | Max 20, `scope` format: `resource:action` |

### 2. Local Registry (SQLite)
| Table | Purpose | Key Indexes |
|---|---|---|
| `skills` | Installed skills | name (UNIQUE), category, status, enabled |
| `installations` | Immutable audit log | skill_id, event, created_at DESC |
| `usage_logs` | High-volume telemetry | skill_id+created_at, event_type |
| `search_cache` | Cached remote results | expires_at |
| `schema_migrations` | Applied migrations | version (PK) |

### 3. Remote Registry Cache
| Type | TTL | File path |
|---|---|---|
| Search results | 24 hours | `cache/search/{sha256(query)}.json` |
| Skill metadata | 7 days | `cache/metadata/{name}.json` |
| Index (all names) | 1 hour | `cache/index.json` |

Stale-while-revalidate: serve expired cache + async refresh within 10% grace period.

### 4. Configuration (merge order)
```
~/.skill-orchestrator/config.json   (global)
        ↓ overridden by
{cwd}/.skill-orchestrator.json      (workspace)
        ↓ overridden by
SKILL_ORCHESTRATOR_* env vars       (environment)
        ↓ overridden by
CLI flags                           (highest priority)
```

Key env vars:
- `SKILL_ORCHESTRATOR_REGISTRY_URL`
- `SKILL_ORCHESTRATOR_AUTH_TOKEN`
- `SKILL_ORCHESTRATOR_LOG_LEVEL`
- `SKILL_ORCHESTRATOR_TELEMETRY_ENABLED`
- `SKILL_ORCHESTRATOR_SKILLS_DIR`

## Migration Strategy

- Files in `migrations/` named `{VERSION}_{NAME}.sql` (zero-padded 3-digit version)
- Runner applies pending migrations in order at startup
- SHA-256 of each file stored in `schema_migrations` for tamper detection
- Migrations are append-only — never edit an applied migration
- All DDL wrapped in `IF NOT EXISTS` / `IF EXISTS` guards for idempotency
