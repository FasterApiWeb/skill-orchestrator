# Technical PRD: skill-orchestrator

## Executive Summary

CLI tool managing AI agent skills.

Auto-discovers platforms, suggests context-aware skills, enables workflows.

Targets developers using Claude Code, Cline, Aider.

---

## Product Requirements

### P0 Requirements

#### P0-1: Skill Discovery & Installation

**What:** Search public registry, display ranked results, install to platform.

**Why:** Users waste time finding relevant skills manually.

**How:**
- `skill search <query>` hits registry API
- Returns top 5-10 ranked by downloads + relevance
- User selects by number or name
- Auto-detects platform (Claude Code vs Cline vs Aider)
- Installs to correct config path

**RACI:**
| Activity | R | A | C | I |
|----------|---|---|---|---|
| API Design | Backend Lead | VP Eng | Security | Product |
| CLI UX | Frontend Lead | VP Eng | - | Users |
| Registry Search | Backend Lead | VP Eng | Security | - |
| Platform Detection | DevOps | VP Eng | Security | - |

---

#### P0-2: Platform Auto-Detection

**What:** Identify installed platforms without user input.

**Why:** Users shouldn't specify platform each time.

**How:**
- Check for `~/.claude-code/config.json`
- Check for `~/.cline/settings.json`
- Check for `~/.aider/config.yml`
- Store detected platforms in cache
- Warn if multiple platforms detected

**RACI:**
| Activity | R | A | C | I |
|----------|---|---|---|---|
| Detection Logic | DevOps | VP Eng | Security | - |
| Config Parsing | Backend Lead | VP Eng | - | - |
| Cache Strategy | Backend Lead | VP Eng | Security | - |

---

#### P0-3: Context-Aware Suggestions

**What:** Recommend skills based on current task.

**Why:** Users don't know which skills solve problems.

**How:**
- Analyze working directory for code files
- Parse recent commands/errors from shell history
- Coding task → suggest `caveman`, `code-graph`, `pr-risk-scorer`
- Q&A task → suggest `caveman` for token savings
- Display suggestions with reasoning

**RACI:**
| Activity | R | A | C | I |
|----------|---|---|---|---|
| Context Analysis | AI/ML Lead | VP Eng | Security | Product |
| Recommendation Engine | Backend Lead | VP Eng | - | - |
| Suggestion UI | Frontend Lead | VP Eng | - | Users |

---

#### P0-4: Help System

**What:** `/help` with 10+ commands documented inline.

**Why:** Users need quick reference without docs.

**How:**
Commands included:
- `/help` - show all commands
- `/search <query>` - find skills
- `/install <name>` - install skill
- `/list` - show installed skills
- `/remove <name>` - uninstall skill
- `/platforms` - show detected platforms
- `/suggest` - get context-aware recommendations
- `/status` - show system health
- `/update <name>` - update skill version
- `/info <name>` - show skill details
- `/cache clear` - clear local cache

**RACI:**
| Activity | R | A | C | I |
|----------|---|---|---|---|
| Command Design | Product Lead | VP Eng | - | Users |
| Help Content | Tech Writer | VP Eng | - | - |
| Implementation | Frontend Lead | VP Eng | - | - |

---

### P1 Requirements

#### P1-1: Skill Chaining

Users chain skills: `pdf-reading → pptx → pdf`.

Single command executes multi-step workflows.

Output of skill N feeds skill N+1.

#### P1-2: Token Tracking

Report tokens used vs saved per session.

Show caveman compression ratio in real-time.

Export usage stats to JSON/CSV.

---

### P2 Requirements

#### P2-1: Team Registry

Private skill registry for organizations.

Auth via API keys or SSO.

Share proprietary skills across teams.

#### P2-2: Versioning

Semantic versioning for all skills.

Rollback to previous versions if broken.

Lock files prevent unexpected updates.

---

## Non-Functional Requirements

### Code Quality

- **Coverage:** 90%+ enforced by codecov in CI
- **SonarQube:** 0 critical/major vulnerabilities, 0 code smells
- **Linting:** ESLint + Prettier (TypeScript)
- **Type Safety:** TypeScript strict mode enabled

### Performance

- Skill search: < 3s end-to-end
- Skill install: < 5s including download
- Help command: < 200ms response time
- Suggestion engine: < 1s analysis time

### Reliability

- Offline mode: use cached registry copy
- Retry logic: 3 attempts with exponential backoff
- Graceful degradation: warn but don't block workflows
- Error recovery: suggest fixes for common issues

### Security

- **Input validation:** Sanitize all user inputs
- **Sandboxing:** Skills run in isolated environments
- **Audit logging:** Track installs/removals/updates
- **Dependency scanning:** npm audit, Snyk, Dependabot
- **Code signing:** Verify skill authenticity before install

### Accessibility

- Screen reader compatible CLI output
- High contrast color schemes supported
- Keyboard-only navigation possible
- WCAG 2.1 Level AA compliance

### Internationalization

- Error messages externalized to JSON files
- UTF-8 support for skill names/descriptions
- Future: Spanish, French, German translations
- Locale detection from system settings

---

## Success Metrics

### Adoption Metrics

- Time to first skill install: < 2 minutes
- Daily active users: 1000+ within 3 months
- Skills installed per user: avg 3-5

### Efficiency Metrics

- Skill discovery hit rate: > 80%
- Token savings reported: avg 30-50% with caveman
- Workflow completion time: 40% faster vs manual

### Quality Metrics

- Bug reports: < 5 per 1000 users monthly
- Support tickets: < 2% of user base monthly
- Uptime: 99.9% for registry API

---

## Acceptance Criteria

### Testing

- 18 E2E test scenarios passing:
  - Search, install, remove workflows
  - Platform detection across OS/configs
  - Context-aware suggestions accuracy
  - Help system command coverage
  - Offline mode fallback behavior
  - Error handling for network failures
  - Skill chaining execution
  - Token tracking accuracy
  - Multi-platform support
  - Cache invalidation logic
  - Concurrent installs handling
  - Version conflict resolution
  - Security vulnerability detection
  - Rollback functionality
  - Team registry auth flows
  - Performance benchmarks met
  - Accessibility validation
  - i18n resource loading

### Documentation

- MkDocs site builds with 0 warnings
- API reference auto-generated from code
- Quickstart guide < 500 words
- Troubleshooting FAQ included

### Security

- `npm audit` shows 0 high/critical vulnerabilities
- OWASP Top 10 mitigations documented
- Penetration test report reviewed by Security

### Compatibility

- Installs cleanly on:
  - macOS 12+ (Intel + ARM)
  - Ubuntu 20.04+ LTS
  - Windows 10+ WSL2
- Works with Node.js 18+ LTS

---

## Open Questions

**Q:** How to handle skill conflicts between platforms?

**Q:** Should we support plugin-style extensions?

**Q:** Private registry pricing model for teams?

**Q:** Telemetry opt-in or opt-out by default?