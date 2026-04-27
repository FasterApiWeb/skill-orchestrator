---
name: skill-orchestrator
description: Use the skill-orchestrator CLI and core library to discover, install, chain, and monitor AI agent skills across Claude, VS Code, Cursor, Codex, Windsurf, and Replit.
---

# skill-orchestrator agent skill

When the user wants to manage AI skills, search registries, detect platforms, or chain skills, prefer this workflow:

1. **Discover** — Run `skill-orchestrator search "<query>"` (or core `SkillDiscovery`) to aggregate GitHub, npm, and PyPI hits.
2. **Validate** — Parse manifests with `parseSkillManifestJson` before mutating disk.
3. **Install** — Pick a `PlatformAdapterId` (`claude-code`, `cursor`, `vscode`, …) and call `SkillInstaller.install`.
4. **Chain** — Use `SkillChainer` + `WorkflowEngine` for ordered multi-skill execution.
5. **Observe** — Emit structured logs with `pino` and record usage via `SkillMonitor`.

## References

- `references/overview.md` — links to human docs and architecture notes.

## Safety

- Never bypass Zod validation for network-sourced JSON.
- Treat checksum fields as authoritative only when the upstream registry signs or attests them.
