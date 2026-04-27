# Purpose

Enterprises adopt AI assistants faster than they can standardize **skills**: reusable instructions, workflows, and safety guardrails. Those assets fragment across SaaS consoles, local dotfiles, IDE extensions, and ad-hoc markdown.

skill-orchestrator provides a **single workflow** that is offline-capable, validated at the boundary, and observable in production:

```text
discover → evaluate → install → chain → monitor
```

## Design principles

| Principle | Implication |
|-----------|---------------|
| Offline-first | SQLite registry, HTTP caches with TTL, stale-while-revalidate semantics |
| Platform-agnostic | One core library; thin adapters per host environment |
| Zero-trust inputs | Zod validation for manifests, config, and remote payloads |
| Idempotent installs | Migrations and filesystem writes are safe to retry |
| Observable | pino logging, usage rows, semantic event bus |
