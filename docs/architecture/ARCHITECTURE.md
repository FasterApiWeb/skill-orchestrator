# Skill-Orchestrator: System Architecture Document

## 1. SYSTEM OVERVIEW

### Problem Statement

Enterprises waste 40-60% of AI interaction time repeating context. Skills are scattered across platforms, no discovery mechanism, manual installs. Teams rebuild same prompts. No metrics on what works.

### Core Capabilities

```
discover → evaluate → install → chain → monitor
```

- **Discover**: Search GitHub, npm, PyPI, Anthropic registry, local files
- **Evaluate**: Compatibility check, dependency resolution, security scan, performance stats
- **Install**: Platform-specific deployment across 7 environments
- **Chain**: Multi-skill workflows with dependency ordering
- **Monitor**: Token savings, error rates, usage patterns, ROI metrics

### Design Principles

1. **Offline-first**: Works without network, caches everything
2. **Platform-agnostic**: Single API, 7 platform adapters
3. **Zero-trust**: Every skill validated before execution
4. **Idempotent**: Same install command = same result
5. **Observable**: Full audit trail + metrics

---

## 2. COMPONENT ARCHITECTURE

### SkillRegistry

Indexes all available skills across sources.

**Responsibilities**:
- Maintain local cache of skill metadata
- Sync from upstream registries (hourly/on-demand)
- Version tracking and changelog management
- Tag/category classification for discovery

**Data Store**:
```
~/.skill-orchestrator/
  registry/
    index.json           # Master index
    cache/
      anthropic/*.json
      github/*.json
      npm/*.json
      pypi/*.json
```

### SkillDiscovery

Searches and ranks skills by intent.

**Search Strategy**:
```
1. Query local registry (instant)
2. If gap detected → web search
3. Fetch top 5-10 results
4. Parse skill format (markdown, JSON, YAML)
5. Score by relevance, recency, ratings
6. Present ranked list to user
```

**Ranking Factors**:
- Keyword match strength (TF-IDF)
- Download count / stars
- Last updated date
- User ratings
- Platform compatibility

### SkillResolver

Handles dependencies and compatibility.

**Resolution Algorithm**:
```
1. Parse skill manifest for dependencies
2. Check installed skills for conflicts
3. Build dependency graph (detect cycles)
4. Compute installation order (topological sort)
5. Verify platform compatibility matrix
6. Generate install plan
```

**Conflict Types**:
- Version incompatibility
- Circular dependencies
- Platform mismatch
- Permission conflicts

### SkillInstaller

Platform-specific installation logic.

**Adapter Interface**:
```
install(skill, config) → Result
uninstall(skill_id) → Result
activate(skill_id) → Result
deactivate(skill_id) → Result
validate_install() → HealthCheck
```

**Platform Adapters** (see Section 4)

### SkillChainer

Orchestrates multi-skill workflows.

**Execution Model**:
```
Input → [Skill A] → [Skill B] → [Skill C] → Output
         ↓           ↓           ↓
      context     context     context
```

**Features**:
- DAG-based execution planning
- Parallel execution where possible
- Error handling + rollback
- Context passing between skills
- Partial result caching

### SkillMonitor

Tracks performance and usage.

**Metrics Collected**:
- Tokens saved per skill invocation
- Execution time (P50, P95, P99)
- Error rate by skill
- User satisfaction scores
- Cost savings (estimated)

**Outputs**:
- Daily/weekly dashboards
- Anomaly detection alerts
- ROI reports for executives
- Skill performance rankings

### HelpEngine

Interactive assistance system.

**Context-Aware Suggestions**:
```
User types: "help with python"
→ Detects: Python file open, pytest in project
→ Suggests: python-testing-skill, debug-helper, docstring-generator
```

**Commands**:
- `/help` - General overview
- `/help <topic>` - Topic-specific guidance
- `/skills` - List installed
- `/skills search <query>` - Discover new
- `/skills install <name>` - Install skill
- `/skills chain <name1,name2>` - Create workflow

---

## 3. DATA FLOW

### Full Request Flow

```
┌──────────────┐
│ User Request │
└──────┬───────┘
       │
       ▼
┌─────────────────┐
│ Intent Classify │ (NLP: detect task type)
└────────┬────────┘
         │
         ▼
┌──────────────────┐
│  Skill Matching  │ (Search local registry)
└────────┬─────────┘
         │
         ▼
    ┌────────┐
    │ Match? │
    └───┬────┘
        │
   ┌────┴────┐
   │         │
  YES        NO
   │         │
   │         ▼
   │    ┌──────────┐
   │    │ Web Scan │ (GitHub/npm/PyPI search)
   │    └────┬─────┘
   │         │
   │         ▼
   │    ┌───────────┐
   │    │ Rank Top  │ (Score 5-10 results)
   │    │   N=10    │
   │    └─────┬─────┘
   │          │
   │          ▼
   │    ┌────────────┐
   │    │  Present   │
   │    │ to User    │
   │    └─────┬──────┘
   │          │
   │          ▼
   │    ┌────────────┐
   │    │User Selects│
   │    └─────┬──────┘
   │          │
   └──────────┘
         │
         ▼
┌─────────────────┐
│    Download     │
└────────┬────────┘
         │
         ▼
┌─────────────────┐
│    Validate     │ (Checksum, security scan)
└────────┬────────┘
         │
         ▼
┌─────────────────┐
│ Resolve Deps    │
└────────┬────────┘
         │
         ▼
┌─────────────────┐
│     Install     │ (Platform adapter)
└────────┬────────┘
         │
         ▼
┌─────────────────┐
│    Activate     │
└────────┬────────┘
         │
         ▼
    ┌────────┐
    │ Chain? │
    └───┬────┘
        │
   ┌────┴────┐
   │         │
  YES        NO
   │         │
   │         ▼
   │    ┌────────┐
   │    │  Done  │
   │    └────────┘
   │
   ▼
┌──────────────┐
│ Build Chain  │
└──────┬───────┘
       │
       ▼
┌──────────────┐
│   Execute    │
└──────┬───────┘
       │
       ▼
┌──────────────┐
│   Monitor    │ (Log metrics)
└──────────────┘
```

### Gap Analysis Flow

```
Request: "Convert PDF to Excel with headers"
    ↓
Skills needed: [pdf-reader, table-extractor, xlsx-writer]
    ↓
Installed: [pdf-reader, xlsx-writer]
    ↓
Gap: table-extractor
    ↓
Web search: "pdf table extraction skill"
    ↓
Results: 
  1. tabula-skill (★4.5, 1.2k downloads)
  2. camelot-skill (★4.7, 800 downloads)
  3. pdfplumber-skill (★4.3, 2k downloads)
    ↓
User selects: tabula-skill
    ↓
Install → Chain: [pdf-reader → tabula-skill → xlsx-writer]
```

---

## 4. PLATFORM ADAPTERS

### Claude.ai Adapter

**Installation Path**: Web UI upload
**Format**: `.skill` file (zip containing SKILL.md)
**Activation**: Settings → Skills → Toggle ON

```
install():
  1. Package skill as .skill zip
  2. Generate upload URL
  3. POST to upload endpoint
  4. Poll until processed
  5. Return skill_id

activate(skill_id):
  1. PATCH /v1/skills/{skill_id}/active
  2. Verify in user profile
```

### Claude Code Adapter

**Installation Path**: `~/.claude/skills/{name}/SKILL.md`
**Format**: Markdown file with frontmatter
**Activation**: Auto-detected in working directory

```
install():
  1. mkdir -p ~/.claude/skills/{name}
  2. Write SKILL.md
  3. Write metadata.json
  4. Restart claude daemon (if needed)

activate():
  - No-op (auto-activated)
```

### VS Code Adapter

**Installation Path**: `.vscode/skills/` or extension command
**Format**: JSON manifest + prompt files
**Activation**: Extension API call

```
install():
  1. Check if extension installed
  2. vscode.workspace.fs.writeFile()
  3. Trigger extension reload

activate():
  1. vscode.extensions.getExtension('skill-manager')
  2. extension.activate(skill_id)
```

### Cursor Adapter

**Installation Path**: `.cursorrules` injection
**Format**: Append to `.cursorrules` file
**Activation**: Restart Cursor

```
install():
  1. Read existing .cursorrules
  2. Append skill content with delimiter
  3. Write back atomically

deactivate():
  1. Strip skill section by delimiter
```

### Codex/GPT Adapter

**Installation Path**: System prompt prefix extraction
**Format**: JSON config file
**Activation**: API wrapper injection

```
install():
  1. Extract system prompt template
  2. Store in ~/.skill-orchestrator/gpt/
  3. Modify API wrapper to inject

activate():
  - Prepend to system message
```

### Windsurf Adapter

**Installation Path**: `.windsurfrules` injection
**Format**: YAML skill definitions
**Activation**: Config reload

```
install():
  1. Parse .windsurfrules (YAML)
  2. Append skill under skills: key
  3. Write back

activate():
  - Automatic on file change
```

### Replit Adapter

**Installation Path**: `.replit` system prompt section
**Format**: TOML configuration
**Activation**: Repl restart

```
install():
  1. Parse .replit (TOML)
  2. Append to [ai] section
  3. Write back

activate():
  - Requires repl restart
```

---

## 5. SECURITY MODEL

### Validation Pipeline

```
Skill Download
    ↓
┌──────────────────┐
│ Checksum Verify  │ (SHA-256 match)
└────────┬─────────┘
         │
         ▼
┌──────────────────┐
│ Signature Check  │ (GPG/Code signing)
└────────┬─────────┘
         │
         ▼
┌──────────────────┐
│ Content Scan     │ (Regex for shell injection)
└────────┬─────────┘
         │
         ▼
┌──────────────────┐
│ Malware Scan     │ (ClamAV integration)
└────────┬─────────┘
         │
         ▼
┌──────────────────┐
│ License Check    │ (SPDX validation)
└────────┬─────────┘
         │
         ▼
     APPROVED
```

### Sandboxed Execution

**Isolation Levels**:
1. **L0 (Read-only)**: Cannot modify files
2. **L1 (File-write)**: Limited to project directory
3. **L2 (Network)**: Egress to allowlisted domains only
4. **L3 (Shell)**: Restricted command whitelist

**Implementation**:
- Linux: seccomp-bpf filters
- macOS: Sandbox.framework
- Windows: Job Objects + AppContainer

### Permission Scopes

Declared in skill manifest:

```yaml
permissions:
  filesystem: read-only
  network: none
  shell: false
  env_vars: [API_KEY, DEBUG]
```

**Enforcement**:
- Runtime checks before capability access
- User confirmation for elevated permissions
- Revocation API for post-install changes

### Audit Logging

**Events Logged**:
- `skill.discovered` (source, query, timestamp)
- `skill.installed` (id, version, checksum, user)
- `skill.activated` (id, permissions_granted)
- `skill.executed` (id, duration, tokens_used)
- `skill.failed` (id, error_code, stack_trace)
- `skill.uninstalled` (id, reason)

**Storage**: 
- Local: `~/.skill-orchestrator/audit.log` (append-only)
- Remote: Optional telemetry to org dashboard

### SBOM Generation

Output on install:

```json
{
  "skill": "pdf-table-extractor",
  "version": "1.2.3",
  "dependencies": [
    {"name": "pdfplumber", "version": "0.9.0", "source": "pypi"},
    {"name": "pandas", "version": "2.0.1", "source": "pypi"}
  ],
  "licenses": ["MIT", "BSD-3-Clause"],
  "checksums": {
    "skill": "sha256:abc123...",
    "pdfplumber": "sha256:def456..."
  },
  "installed_at": "2026-04-25T10:30:00Z",
  "installed_by": "user@example.com"
}
```

---

## 6. API CONTRACT (TypeScript)

The public surface is implemented in `@skill-orchestrator/core` and consumed by the CLI.

### SkillRegistry

```typescript
export class SkillRegistry {
  constructor(opts: SkillRegistryOptions);
  close(): void;
  listInstalled(): SkillRow[];
  getByName(name: string): SkillRow | undefined;
  upsertSkill(row: UpsertSkillInput): number;
  setStatus(name: string, status: InstallStatus): void;
  recordInstallationEvent(input: InstallationEventInput): void;
  cacheSearchResult(query: string, result: RemoteSearchResult, registryUrl: string, expiresAtIso: string): void;
  getCachedSearch(query: string): RemoteSearchResult | null;
  recordUsage(input: UsageRecordInput): void;
}
```

### SkillDiscovery

```typescript
export class SkillDiscovery {
  constructor(opts: SkillDiscoveryOptions);
  search(query: string, limit?: number): Promise<RemoteSearchResult>;
  rank(items: RemoteSkillEntry[], query: string): RemoteSkillEntry[];
}
```

### SkillResolver

```typescript
export class SkillResolver {
  plan(manifest: SkillManifest, knownVersions: Map<string, string>): ResolvePlan;
  assertCompatible(manifest: SkillManifest, knownVersions: Map<string, string>): void;
}
```

### SkillInstaller

```typescript
export class SkillInstaller {
  constructor(log?: Logger);
  getAdapter(id: PlatformAdapterId): PlatformAdapter;
  listAdapters(): PlatformAdapterId[];
  install(adapterId: PlatformAdapterId, ctx: InstallContext): void;
}
```

### SkillChainer & WorkflowEngine

```typescript
export class SkillChainer {
  constructor(installedNames: Set<string>);
  validate(def: ChainDefinition): void;
  plan(def: ChainDefinition): string[];
}

export class WorkflowEngine {
  runChain<T>(steps: WorkflowStep<T>[], initial: T, timeoutMs?: number): Promise<T>;
}
```

### SkillMonitor & TokenTracker

```typescript
export class SkillMonitor {
  constructor(registry: SkillRegistry, log?: Logger);
  recordExecution(record: ExecutionRecord): Promise<void>;
}

export class TokenTracker {
  recordSessionBaseline(tokens: number): void;
  recordSaved(tokens: number): void;
  totalSaved(): number;
}
```

### Error Types

```typescript
export abstract class SkillError extends Error {
  abstract readonly code: string;
  readonly recoverable: boolean;
  readonly i18nKey: string;
}

// Install / validation
export class InstallError extends SkillError {}
export class DependencyError extends SkillError {}
export class PlatformMismatchError extends SkillError {}
export class PermissionDeniedError extends SkillError {}
export class ChecksumMismatchError extends SkillError {}
export class ValidationError extends SkillError {}

// Activation
export class ActivationError extends SkillError {}
export class AlreadyActiveError extends SkillError {}
export class ActivationConflictError extends SkillError {}

// Chaining
export class ChainError extends SkillError {}
export class CyclicDependencyError extends SkillError {}
export class SkillNotFoundError extends SkillError {}
export class ExecutionTimeoutError extends SkillError {}

// Database migrations
export class MigrationError extends SkillError {}
```

### Event System

```typescript
export type SkillOrchestratorEventType =
  | 'skill.discovered'
  | 'skill.installed'
  | 'skill.activated'
  | 'skill.failed'
  | 'skill.uninstalled'
  | 'skill.chain.started'
  | 'skill.chain.completed';

export interface SkillOrchestratorEvent<T = unknown> {
  type: SkillOrchestratorEventType;
  timestamp: string;
  data: T;
}

export class EventBus {
  subscribe<T>(eventType: SkillOrchestratorEventType, handler: EventHandler<T>): Subscription;
  publish<T>(event: SkillOrchestratorEvent<T>): void;
}
```

**Example**:

```typescript
const bus = new EventBus(logger);
bus.subscribe('skill.installed', (e) => logger.info(e, 'installed'));
bus.subscribe('skill.failed', (e) => logger.error(e, 'failed'));
```

### Error Handling Strategy

1. **Fail Fast**: Validation errors → abort immediately
2. **Retry with Backoff**: Network errors → 3 attempts, exponential backoff
3. **Graceful Degradation**: Monitoring failure → continue, log locally
4. **Transactional**: Install failure → rollback all changes
5. **User Notification**: All errors surface via CLI/UI with actionable messages

---

## End of Architecture Document