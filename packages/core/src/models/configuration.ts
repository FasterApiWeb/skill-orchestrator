import type { Trigger } from './skill-manifest';

/**
 * @module configuration
 * Three-tier configuration system:
 *   1. Global: ~/.skill-orchestrator/config.json
 *   2. Workspace: {cwd}/.skill-orchestrator.json (overrides global)
 *   3. Env vars: SKILL_ORCHESTRATOR_* (overrides both)
 *
 * Merge order (later wins): global → workspace → env vars → CLI flags
 */

// ─── Sub-types ────────────────────────────────────────────────────────────────

/**
 * Log level options.
 * Maps to standard syslog severity levels.
 */
export type LogLevel = 'silent' | 'error' | 'warn' | 'info' | 'debug' | 'trace';

/**
 * Proxy configuration for registry HTTP requests.
 */
export interface ProxyConfig {
  /** HTTP/HTTPS proxy URL. Example: "http://proxy.corp.com:8080" */
  url: string;
  /** Comma-separated list of hosts/patterns that bypass the proxy */
  noProxy?: string;
  /**
   * Whether to verify TLS certificates of the proxy.
   * @default true
   */
  strictSsl?: boolean;
}

/**
 * Auto-update policy.
 */
export interface UpdatePolicy {
  /**
   * Whether to automatically check for updates in the background.
   * @default true
   */
  enabled: boolean;
  /**
   * Check interval in hours.
   * @default 24
   * @minimum 1
   * @maximum 720
   */
  intervalHours: number;
  /**
   * Whether to automatically install non-breaking updates (patch/minor).
   * Major updates always require explicit user approval.
   * @default false
   */
  autoInstall: boolean;
  /**
   * Semver range for auto-install safety.
   * Only updates matching this range are auto-installed.
   * @default "patch"
   * @example "patch", "minor", "^1.0.0"
   */
  autoInstallRange: string;
}

/**
 * Telemetry and analytics opt-in.
 */
export interface TelemetryConfig {
  /**
   * Whether to send anonymized usage statistics.
   * Includes: skill name, event type, duration. Never includes file contents.
   * @default true
   */
  enabled: boolean;
  /**
   * Telemetry endpoint. Override for corporate environments.
   * @default "https://telemetry.skill-orchestrator.dev/v1/events"
   */
  endpoint?: string;
}

/**
 * Registry connection settings.
 */
export interface RegistryConfig {
  /**
   * Primary registry URL.
   * @default "https://registry.skill-orchestrator.dev"
   */
  url: string;
  /**
   * Additional registry mirrors checked in order on primary failure.
   * Maximum 3 mirrors.
   */
  mirrors?: string[];
  /**
   * Authentication token for private registries.
   * Supports environment variable reference: "${SKILL_REGISTRY_TOKEN}"
   */
  authToken?: string;
  /**
   * Request timeout in milliseconds.
   * @default 10000
   * @minimum 1000
   * @maximum 60000
   */
  timeoutMs?: number;
  /**
   * Whether to verify TLS certificates.
   * @default true
   */
  strictSsl?: boolean;
}

/**
 * Storage path overrides.
 * Defaults resolve relative to $HOME on all platforms.
 */
export interface StorageConfig {
  /**
   * Directory where skills are installed.
   * @default "~/.skill-orchestrator/skills"
   */
  skillsDir?: string;
  /**
   * Directory for the SQLite registry database.
   * @default "~/.skill-orchestrator"
   */
  dataDir?: string;
  /**
   * Directory for HTTP cache files.
   * @default "~/.skill-orchestrator/cache"
   */
  cacheDir?: string;
  /**
   * Directory for log files.
   * @default "~/.skill-orchestrator/logs"
   */
  logsDir?: string;
}

// ─── Global Config ────────────────────────────────────────────────────────────

/**
 * Global configuration: ~/.skill-orchestrator/config.json
 * All fields are optional — defaults applied at runtime.
 *
 * @example ~/.skill-orchestrator/config.json
 * ```json
 * {
 *   "registry": { "url": "https://registry.skill-orchestrator.dev" },
 *   "log": { "level": "info" },
 *   "update": { "enabled": true, "intervalHours": 24, "autoInstall": false, "autoInstallRange": "patch" },
 *   "telemetry": { "enabled": true }
 * }
 * ```
 */
export interface GlobalConfig {
  /**
   * Config file schema version for forward-compatibility detection.
   * @default 1
   */
  configVersion?: 1;

  /** Registry connection settings */
  registry?: RegistryConfig;

  /**
   * Log level for the orchestrator process.
   * @default "info"
   */
  log?: {
    level?: LogLevel;
    /**
     * Whether to emit structured JSON logs (for log aggregators).
     * @default false
     */
    json?: boolean;
    /**
     * Maximum log file size in MB before rotation.
     * @default 10
     */
    maxSizeMb?: number;
    /**
     * Number of rotated log files to retain.
     * @default 3
     */
    maxFiles?: number;
  };

  /** Automatic update policy */
  update?: UpdatePolicy;

  /** Telemetry opt-in */
  telemetry?: TelemetryConfig;

  /** HTTP proxy for all registry requests */
  proxy?: ProxyConfig;

  /** Storage path overrides */
  storage?: StorageConfig;

  /**
   * Globally disabled skill names.
   * Skills in this list are never activated regardless of workspace config.
   */
  disabledSkills?: string[];

  /**
   * Maximum concurrent skill invocations.
   * @default 4
   * @minimum 1
   * @maximum 32
   */
  maxConcurrency?: number;
}

// ─── Workspace Config ─────────────────────────────────────────────────────────

/**
 * Workspace override: {cwd}/.skill-orchestrator.json
 * Only skill-selection and project-specific overrides — NOT security/registry settings.
 * Security-sensitive fields (authToken, proxy.url) are IGNORED in workspace config.
 *
 * @example .skill-orchestrator.json
 * ```json
 * {
 *   "skills": ["git-commit-helper", "eslint-fixer"],
 *   "disabled": ["daily-standup-bot"],
 *   "env": { "AI_MODEL": "gpt-4o" },
 *   "triggers": { "git-commit-helper": { "command": "git commit" } }
 * }
 * ```
 */
export interface WorkspaceConfig {
  /**
   * Explicit list of skill names active in this workspace.
   * If omitted, all installed+enabled skills are active.
   * Use this to opt-in to specific skills per project.
   */
  skills?: string[];

  /**
   * Skill names explicitly disabled in this workspace.
   * Takes precedence over `skills` allow-list.
   */
  disabled?: string[];

  /**
   * Workspace-scoped environment variables injected into skill processes.
   * Values can reference existing env vars: "${MY_VAR}"
   */
  env?: Record<string, string>;

  /**
   * Per-skill trigger overrides for this workspace.
   * Merges with (not replaces) trigger list from skill manifest.
   * Keys are skill names.
   */
  triggers?: Record<string, Partial<Trigger>>;

  /**
   * Log level override for this workspace session.
   * Cannot be set lower than the global config's log level.
   */
  logLevel?: LogLevel;
}

// ─── Environment Variable Overrides ──────────────────────────────────────────

/**
 * All supported SKILL_ORCHESTRATOR_* environment variables.
 * Each variable overrides the corresponding config field.
 * Env vars are always the highest priority tier.
 *
 * String values are parsed according to field type:
 *   - boolean:  "true" | "1" | "yes" → true; anything else → false
 *   - number:   parseInt / parseFloat
 *   - string[]: comma-separated, e.g. "skill-a,skill-b"
 *
 * @example Shell
 * ```bash
 * export SKILL_ORCHESTRATOR_REGISTRY_URL="https://my.private-registry.com"
 * export SKILL_ORCHESTRATOR_LOG_LEVEL="debug"
 * export SKILL_ORCHESTRATOR_TELEMETRY_ENABLED="false"
 * export SKILL_ORCHESTRATOR_AUTH_TOKEN="sk-abc123"
 * ```
 */
export interface EnvVarOverrides {
  /**
   * SKILL_ORCHESTRATOR_REGISTRY_URL
   * Overrides: registry.url
   */
  SKILL_ORCHESTRATOR_REGISTRY_URL?: string;

  /**
   * SKILL_ORCHESTRATOR_AUTH_TOKEN
   * Overrides: registry.authToken
   * Set this in CI/CD instead of committing tokens to config.json.
   */
  SKILL_ORCHESTRATOR_AUTH_TOKEN?: string;

  /**
   * SKILL_ORCHESTRATOR_LOG_LEVEL
   * Overrides: log.level
   * Values: "silent" | "error" | "warn" | "info" | "debug" | "trace"
   */
  SKILL_ORCHESTRATOR_LOG_LEVEL?: LogLevel;

  /**
   * SKILL_ORCHESTRATOR_LOG_JSON
   * Overrides: log.json
   * Values: "true" | "false"
   */
  SKILL_ORCHESTRATOR_LOG_JSON?: string;

  /**
   * SKILL_ORCHESTRATOR_TELEMETRY_ENABLED
   * Overrides: telemetry.enabled
   * Values: "true" | "false"
   */
  SKILL_ORCHESTRATOR_TELEMETRY_ENABLED?: string;

  /**
   * SKILL_ORCHESTRATOR_SKILLS_DIR
   * Overrides: storage.skillsDir
   * Example: "/opt/company/skills"
   */
  SKILL_ORCHESTRATOR_SKILLS_DIR?: string;

  /**
   * SKILL_ORCHESTRATOR_DATA_DIR
   * Overrides: storage.dataDir
   */
  SKILL_ORCHESTRATOR_DATA_DIR?: string;

  /**
   * SKILL_ORCHESTRATOR_CACHE_DIR
   * Overrides: storage.cacheDir
   */
  SKILL_ORCHESTRATOR_CACHE_DIR?: string;

  /**
   * SKILL_ORCHESTRATOR_MAX_CONCURRENCY
   * Overrides: maxConcurrency
   * Values: integer string, e.g. "8"
   */
  SKILL_ORCHESTRATOR_MAX_CONCURRENCY?: string;

  /**
   * SKILL_ORCHESTRATOR_PROXY_URL
   * Overrides: proxy.url
   * Example: "http://proxy.corp.com:8080"
   */
  SKILL_ORCHESTRATOR_PROXY_URL?: string;

  /**
   * SKILL_ORCHESTRATOR_NO_PROXY
   * Overrides: proxy.noProxy
   * Comma-separated hosts: "localhost,127.0.0.1,*.corp.com"
   */
  SKILL_ORCHESTRATOR_NO_PROXY?: string;

  /**
   * SKILL_ORCHESTRATOR_UPDATE_ENABLED
   * Overrides: update.enabled
   */
  SKILL_ORCHESTRATOR_UPDATE_ENABLED?: string;

  /**
   * SKILL_ORCHESTRATOR_TIMEOUT_MS
   * Overrides: registry.timeoutMs
   */
  SKILL_ORCHESTRATOR_TIMEOUT_MS?: string;
}

/**
 * Resolved config after merging all three tiers.
 * This is what the runtime sees after full resolution.
 * All optional fields are filled with defaults.
 */
export interface ResolvedConfig {
  registry: RegistryConfig;
  log: Required<NonNullable<GlobalConfig['log']>>;
  update: Required<UpdatePolicy>;
  telemetry: Required<TelemetryConfig>;
  proxy: ProxyConfig | null;
  storage: Required<StorageConfig>;
  disabledSkills: string[];
  maxConcurrency: number;
  workspace: WorkspaceConfig | null;
}
