# Data schemas

Runtime validation uses **Zod** in `packages/core/src/models/*.zod.ts`. Declarative **JSON Schema** drafts live beside them for tooling integration:

| Artifact | TypeScript | JSON Schema | Zod module |
|----------|------------|-------------|------------|
| Skill manifest (`skill.json`) | `SkillManifest` | `skill-manifest.schema.json` | `skill-manifest.zod.ts` |
| Global config | `GlobalConfig` | `configuration.schema.json` | `configuration.zod.ts` |
| Remote search payload | `RemoteSearchResult` | `remote-registry.schema.json` | `remote-registry.zod.ts` |
| Local registry rows | `SkillRow`, … | _(see SQL migrations)_ | — |

## Example: validating a manifest

```typescript
import { parseSkillManifestJson } from '@skill-orchestrator/core';

const manifest = parseSkillManifestJson(JSON.parse(fs.readFileSync('skill.json', 'utf8')));
```

## SQLite

The local registry schema is defined in `packages/core/migrations/001_initial_schema.sql` with additive migrations such as `002_add_install_target.sql`.
