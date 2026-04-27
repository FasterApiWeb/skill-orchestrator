/**
 * @module skill-manifest
 * Schema for .skill package manifests (skill.json)
 * Version: 1.0.0
 */

// ─── Enums ───────────────────────────────────────────────────────────────────

/** Supported runtime platforms for skill execution */
export type Platform = 'darwin' | 'linux' | 'win32' | 'android' | 'ios' | 'web';

/** Supported shell environments */
export type Shell = 'bash' | 'zsh' | 'fish' | 'powershell' | 'cmd';

/** SPDX license identifiers (subset) */
export type SpdxLicense =
  | 'MIT'
  | 'Apache-2.0'
  | 'GPL-3.0'
  | 'BSD-2-Clause'
  | 'BSD-3-Clause'
  | 'ISC'
  | 'MPL-2.0'
  | 'LGPL-3.0'
  | 'UNLICENSED'
  // eslint-disable-next-line @typescript-eslint/ban-types -- open union: literals + arbitrary SPDX strings
  | (string & {});

/** Skill category for registry classification */
export type SkillCategory =
  | 'productivity'
  | 'developer-tools'
  | 'data'
  | 'ai'
  | 'media'
  | 'security'
  | 'communication'
  | 'finance'
  | 'health'
  | 'utility'
  | 'game'
  | 'education'
  // eslint-disable-next-line @typescript-eslint/ban-types -- open union: known categories + custom strings
  | (string & {});

// ─── Sub-types ────────────────────────────────────────────────────────────────

/**
 * Semantic version string constraint.
 * Supports: "1.2.3", "^1.2.3", "~1.2.3", ">=1.0.0 <2.0.0", "*"
 */
export type SemverRange = string;

/**
 * Compatibility declaration for a specific platform.
 * At least one of `platform` or `shell` must be specified.
 */
export interface CompatibilityEntry {
  /** Target OS platform */
  platform?: Platform;
  /** Minimum OS version (semver or platform-native string, e.g. "14.0") */
  minVersion?: string;
  /** Required shell environment */
  shell?: Shell;
  /** Node.js version range required */
  node?: SemverRange;
  /** Python version range required */
  python?: SemverRange;
}

/**
 * External skill or package dependency.
 */
export interface Dependency {
  /** Dependency name as published in the skill registry or npm/pypi */
  name: string;
  /** Semver range (e.g. "^2.1.0") */
  version: SemverRange;
  /**
   * Registry where the dependency is sourced.
   * Defaults to "skill-registry" if omitted.
   */
  // eslint-disable-next-line @typescript-eslint/ban-types -- open union: known registries + custom ids
  registry?: 'skill-registry' | 'npm' | 'pypi' | 'cargo' | (string & {});
  /** Whether this dependency is required at runtime vs. build-time only */
  optional?: boolean;
}

/**
 * Trigger defines when/how the skill auto-activates.
 * At least one field must be set.
 */
export interface Trigger {
  /** CLI command pattern that invokes this skill (e.g. "git commit") */
  command?: string;
  /**
   * Glob patterns for file types that activate the skill.
   * Example: ["*.ts", "*.js"]
   */
  fileTypes?: string[];
  /**
   * Keyword list for registry search matching.
   * Maximum 20 keywords.
   */
  keywords?: string[];
  /**
   * Cron expression for scheduled execution.
   * Example: "0 9 * * 1-5" (weekdays at 9am)
   */
  schedule?: string;
  /**
   * Event names emitted by the orchestrator runtime.
   * Example: ["file:created", "git:commit"]
   */
  events?: string[];
}

/**
 * Permission the skill requests from the host environment.
 * Follows capability-based model.
 */
export interface Permission {
  /**
   * Permission scope identifier.
   * Format: "resource:action" (e.g. "fs:read", "network:outbound")
   */
  scope: string;
  /** Human-readable reason shown to the user during install */
  reason: string;
  /** Whether this permission is required (false = optional/graceful degradation) */
  required: boolean;
}

/**
 * Author contact information.
 */
export interface Author {
  /** Display name */
  name: string;
  /** Contact email */
  email?: string;
  /** Author's website or profile URL */
  url?: string;
}

// ─── Root Manifest ────────────────────────────────────────────────────────────

/**
 * Root schema for skill.json — the manifest file inside a .skill package.
 *
 * @example
 * ```json
 * {
 *   "name": "git-commit-helper",
 *   "version": "1.0.0",
 *   "description": "AI-powered commit message suggestions",
 *   "author": { "name": "Jane Doe", "email": "jane@example.com" },
 *   "license": "MIT",
 *   "category": "developer-tools",
 *   "compatibility": [{ "platform": "darwin" }, { "platform": "linux" }],
 *   "dependencies": [{ "name": "openai-bridge", "version": "^3.0.0" }],
 *   "triggers": [{ "command": "git commit", "keywords": ["git", "commit"] }],
 *   "permissions": [{ "scope": "fs:read", "reason": "Read staged files", "required": true }]
 * }
 * ```
 */
export interface SkillManifest {
  /**
   * Unique package name.
   * Rules: lowercase alphanumeric, hyphens allowed, no leading/trailing hyphens.
   * Max 214 characters.
   * @pattern ^(?!-)[a-z0-9-]{1,214}(?<!-)$
   */
  name: string;

  /**
   * Semantic version string (strict semver: MAJOR.MINOR.PATCH).
   * Pre-release and build metadata allowed: "1.0.0-beta.1", "1.0.0+build.42"
   * @pattern ^\d+\.\d+\.\d+(?:-[\w.]+)?(?:\+[\w.]+)?$
   */
  version: string;

  /**
   * One-line description of what the skill does.
   * Min 10 characters, max 280 characters.
   */
  description: string;

  /** Author contact information */
  author: Author;

  /**
   * SPDX license identifier or "UNLICENSED".
   * @see https://spdx.org/licenses/
   */
  license: SpdxLicense;

  /**
   * Skill category for registry browsing.
   * Must be one of the defined SkillCategory values.
   */
  category: SkillCategory;

  /**
   * Minimum skill-orchestrator runtime version this skill requires.
   * @default "*"
   */
  engineVersion?: SemverRange;

  /**
   * Supported platforms and environments.
   * If empty or omitted, assumed compatible with all platforms.
   * Maximum 8 entries.
   */
  compatibility?: CompatibilityEntry[];

  /**
   * External dependencies.
   * Maximum 50 dependencies.
   */
  dependencies?: Dependency[];

  /**
   * Conditions that activate the skill.
   * At least one trigger recommended for auto-activation.
   * Maximum 10 triggers.
   */
  triggers?: Trigger[];

  /**
   * Permissions the skill requests.
   * All required permissions shown to user at install time.
   * Maximum 20 permissions.
   */
  permissions?: Permission[];

  /**
   * URL to the skill's homepage or documentation.
   * @format uri
   */
  homepage?: string;

  /**
   * URL to the skill's source repository.
   * @format uri
   */
  repository?: string;

  /**
   * Search tags (in addition to trigger keywords).
   * Maximum 20 tags, each max 30 characters.
   */
  tags?: string[];

  /**
   * Whether this skill is private (not published to public registry).
   * @default false
   */
  private?: boolean;

  /**
   * Path to the skill's main entry point, relative to package root.
   * @default "index.js"
   */
  main?: string;

  /**
   * Map of script names to shell commands.
   * @example { "test": "jest", "build": "tsc" }
   */
  scripts?: Record<string, string>;
}

// ─── Validation Rules (as JSDoc reference) ───────────────────────────────────

/**
 * Validation rules enforced at install/publish time:
 *
 * name:
 *   - Required
 *   - Pattern: /^(?!-)[a-z0-9-]{1,214}(?<!-)$/
 *   - Cannot start or end with hyphen
 *   - Cannot contain uppercase letters or spaces
 *
 * version:
 *   - Required
 *   - Must be strict semver: "MAJOR.MINOR.PATCH[-pre][+build]"
 *   - Cannot be "0.0.0"
 *
 * description:
 *   - Required
 *   - Min length: 10 characters
 *   - Max length: 280 characters
 *   - Cannot be identical to `name`
 *
 * author.name:
 *   - Required
 *   - Min length: 1, max length: 100
 *
 * author.email:
 *   - Optional, must be valid RFC 5322 email if provided
 *
 * author.url:
 *   - Optional, must be valid https:// URL if provided
 *
 * license:
 *   - Required
 *   - Warned (not errored) if not a recognized SPDX identifier
 *
 * category:
 *   - Required
 *   - Must be one of the defined SkillCategory values (extensible with warning)
 *
 * compatibility[]:
 *   - Max 8 entries
 *   - Each entry must have at least one field set
 *   - `minVersion` validated as semver if `platform` is set
 *   - `schedule` validated as cron expression (5 or 6 fields)
 *
 * dependencies[]:
 *   - Max 50 entries
 *   - `version` must be valid semver range (validated by semver library)
 *   - No circular dependencies (checked at install time, not publish time)
 *   - No duplicate `name` entries
 *
 * triggers[]:
 *   - Max 10 entries
 *   - Each trigger must have at least one field set
 *   - `keywords` max 20 per trigger, each max 50 chars
 *   - `schedule` validated as valid cron (5 or 6 fields)
 *   - `fileTypes` must be valid glob patterns
 *
 * permissions[]:
 *   - Max 20 entries
 *   - `scope` pattern: /^[a-z][a-z0-9-]*:[a-z][a-z0-9-*]*$/
 *   - `reason` min 10 chars, max 200 chars
 *   - No duplicate `scope` entries
 *
 * tags[]:
 *   - Max 20 entries
 *   - Each tag max 30 chars, lowercase alphanumeric + hyphens only
 */
export type ValidationRules = never; // documentation only
