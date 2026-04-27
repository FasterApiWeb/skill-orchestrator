/**
 * @module local-registry
 * SQLite-backed local registry for installed skills.
 * Database location: ~/.skill-orchestrator/registry.db
 */

// ─── TypeScript Interfaces ────────────────────────────────────────────────────

/** Install status lifecycle */
export type InstallStatus =
  | "installing"
  | "installed"
  | "update-available"
  | "failed"
  | "uninstalling";

/** Log level for usage events */
export type UsageEventType =
  | "invoke"
  | "trigger-match"
  | "error"
  | "permission-denied"
  | "update-check";

/**
 * Row in the `skills` table.
 * One row per installed skill (unique by name).
 */
export interface SkillRow {
  /** Primary key (auto-increment) */
  id: number;
  /** Package name — unique constraint */
  name: string;
  /** Installed semver version */
  version: string;
  /** Skill category from manifest */
  category: string;
  /** Absolute path to unpacked .skill directory */
  install_path: string;
  /** Stringified SkillManifest JSON */
  manifest_json: string;
  /** SHA-256 of the .skill package file at install time */
  checksum: string;
  /** Whether the skill is currently active */
  enabled: boolean;
  /** Current lifecycle status */
  status: InstallStatus;
  /** ISO-8601 timestamp of install */
  installed_at: string;
  /** ISO-8601 timestamp of last update */
  updated_at: string;
  /** ISO-8601 timestamp of last successful invocation */
  last_used_at: string | null;
  /** Granted permissions as JSON array of scope strings */
  granted_permissions_json: string;

  /** Platform adapter id used for installation (e.g. cursor, claude-code). */
  install_target: string;
}

/**
 * Row in the `installations` table.
 * Immutable audit log — one row per install/update/uninstall event.
 */
export interface InstallationRow {
  /** Primary key (auto-increment) */
  id: number;
  /** References skills.id */
  skill_id: number;
  /** Version that was installed/updated/removed */
  version: string;
  /** Type of event */
  event: "install" | "update" | "uninstall" | "enable" | "disable";
  /** Previous version (for update events) */
  previous_version: string | null;
  /** Source of installation (registry URL or local path) */
  source: string;
  /** Whether install was triggered by user or auto-update */
  user_initiated: boolean;
  /** ISO-8601 timestamp */
  created_at: string;
  /** Human-readable error message if event failed */
  error_message: string | null;
}

/**
 * Row in the `usage_logs` table.
 * High-volume telemetry — rotated at 10,000 rows per skill.
 */
export interface UsageLogRow {
  /** Primary key (auto-increment) */
  id: number;
  /** References skills.id */
  skill_id: number;
  /** Type of usage event */
  event_type: UsageEventType;
  /** Trigger that caused invocation (trigger index or "manual") */
  trigger_source: string | null;
  /** Execution duration in milliseconds */
  duration_ms: number | null;
  /** Whether execution succeeded */
  success: boolean;
  /** Error code if success=false */
  error_code: string | null;
  /** Additional structured context as JSON */
  context_json: string | null;
  /** ISO-8601 timestamp */
  created_at: string;
}

/**
 * Row in the `search_cache` table.
 * Cached responses from the remote registry index.
 */
export interface SearchCacheRow {
  /** Primary key — the normalized search query string */
  query: string;
  /** Stringified SearchResult[] JSON */
  results_json: string;
  /** Total result count from remote (may exceed cached page) */
  total_count: number;
  /** ISO-8601 timestamp when cache was written */
  cached_at: string;
  /** ISO-8601 expiry timestamp (cached_at + TTL) */
  expires_at: string;
  /** Which registry URL was queried */
  registry_url: string;
}

// ─── SQLite Schema ────────────────────────────────────────────────────────────

/**
 * Full DDL for the local registry database.
 * Apply via migration runner — see migrations/ below.
 *
 * Pragmas applied at connection time (not stored in schema):
 *   PRAGMA journal_mode = WAL;
 *   PRAGMA foreign_keys = ON;
 *   PRAGMA synchronous = NORMAL;
 *   PRAGMA temp_store = MEMORY;
 *   PRAGMA cache_size = -8000;  -- 8MB page cache
 */
export const LOCAL_REGISTRY_DDL = `
-- ─── skills ──────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS skills (
  id                       INTEGER  PRIMARY KEY AUTOINCREMENT,
  name                     TEXT     NOT NULL UNIQUE,
  version                  TEXT     NOT NULL,
  category                 TEXT     NOT NULL,
  install_path             TEXT     NOT NULL,
  manifest_json            TEXT     NOT NULL,
  checksum                 TEXT     NOT NULL,
  enabled                  INTEGER  NOT NULL DEFAULT 1,        -- BOOLEAN (0/1)
  status                   TEXT     NOT NULL DEFAULT 'installed'
                           CHECK (status IN (
                             'installing','installed','update-available',
                             'failed','uninstalling'
                           )),
  installed_at             TEXT     NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ','now')),
  updated_at               TEXT     NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ','now')),
  last_used_at             TEXT,
  granted_permissions_json TEXT     NOT NULL DEFAULT '[]'
);

-- Fast lookups used by the orchestrator hot-path
CREATE INDEX IF NOT EXISTS idx_skills_name     ON skills (name);
CREATE INDEX IF NOT EXISTS idx_skills_category ON skills (category);
CREATE INDEX IF NOT EXISTS idx_skills_status   ON skills (status);
CREATE INDEX IF NOT EXISTS idx_skills_enabled  ON skills (enabled);

-- Auto-update updated_at on every row change
CREATE TRIGGER IF NOT EXISTS skills_updated_at
  AFTER UPDATE ON skills
  FOR EACH ROW
BEGIN
  UPDATE skills SET updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now')
  WHERE id = NEW.id;
END;

-- ─── installations ────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS installations (
  id               INTEGER  PRIMARY KEY AUTOINCREMENT,
  skill_id         INTEGER  NOT NULL REFERENCES skills (id) ON DELETE CASCADE,
  version          TEXT     NOT NULL,
  event            TEXT     NOT NULL
                   CHECK (event IN ('install','update','uninstall','enable','disable')),
  previous_version TEXT,
  source           TEXT     NOT NULL,
  user_initiated   INTEGER  NOT NULL DEFAULT 1,  -- BOOLEAN
  created_at       TEXT     NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ','now')),
  error_message    TEXT
);

CREATE INDEX IF NOT EXISTS idx_installations_skill_id  ON installations (skill_id);
CREATE INDEX IF NOT EXISTS idx_installations_event     ON installations (event);
CREATE INDEX IF NOT EXISTS idx_installations_created   ON installations (created_at DESC);

-- ─── usage_logs ───────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS usage_logs (
  id             INTEGER  PRIMARY KEY AUTOINCREMENT,
  skill_id       INTEGER  NOT NULL REFERENCES skills (id) ON DELETE CASCADE,
  event_type     TEXT     NOT NULL
                 CHECK (event_type IN (
                   'invoke','trigger-match','error','permission-denied','update-check'
                 )),
  trigger_source TEXT,
  duration_ms    INTEGER,
  success        INTEGER  NOT NULL DEFAULT 1,  -- BOOLEAN
  error_code     TEXT,
  context_json   TEXT,
  created_at     TEXT     NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ','now'))
);

CREATE INDEX IF NOT EXISTS idx_usage_skill_id   ON usage_logs (skill_id);
CREATE INDEX IF NOT EXISTS idx_usage_event_type ON usage_logs (event_type);
CREATE INDEX IF NOT EXISTS idx_usage_created    ON usage_logs (created_at DESC);
-- Composite for per-skill time-range queries
CREATE INDEX IF NOT EXISTS idx_usage_skill_created ON usage_logs (skill_id, created_at DESC);

-- ─── search_cache ─────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS search_cache (
  query          TEXT  PRIMARY KEY,
  results_json   TEXT  NOT NULL,
  total_count    INTEGER NOT NULL DEFAULT 0,
  cached_at      TEXT  NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ','now')),
  expires_at     TEXT  NOT NULL,
  registry_url   TEXT  NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_cache_expires ON search_cache (expires_at);

-- ─── schema_migrations ───────────────────────────────────────────────────────
-- Tracks applied migrations. Never modify applied rows.
CREATE TABLE IF NOT EXISTS schema_migrations (
  version     TEXT    PRIMARY KEY,   -- e.g. "001", "002"
  name        TEXT    NOT NULL,      -- e.g. "create_skills_table"
  applied_at  TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ','now')),
  checksum    TEXT    NOT NULL       -- SHA-256 of migration SQL for tamper detection
);
`;

// ─── Migration Strategy ───────────────────────────────────────────────────────

/**
 * Migration file conventions:
 *
 * Location:   ~/.skill-orchestrator/migrations/
 * Filename:   {VERSION}_{NAME}.sql
 * Examples:
 *   001_create_skills_table.sql
 *   002_add_category_index.sql
 *   003_add_granted_permissions.sql
 *
 * Rules:
 * 1. Migrations are append-only — NEVER edit a previously applied migration.
 * 2. Each file is idempotent: wrap DDL in IF NOT EXISTS / IF EXISTS guards.
 * 3. VERSION is zero-padded 3-digit integer — sort order determines apply order.
 * 4. NAME is snake_case description of the change.
 * 5. Checksum (SHA-256 of file content) stored in schema_migrations at apply time.
 *    Mismatch on re-check aborts startup with a fatal error.
 * 6. Down-migrations are NOT supported — use additive changes only.
 *    To remove a column: add a new table, copy data, rename (3-step rename).
 *
 * Runner algorithm (pseudo-code):
 *   applied = SELECT version FROM schema_migrations ORDER BY version ASC
 *   files   = listDir("migrations/").filter(/^\d{3}_.*\.sql$/).sort()
 *   pending = files.filter(f => !applied.includes(f.version))
 *   for migration of pending:
 *     db.exec("BEGIN")
 *     db.exec(migration.sql)
 *     db.run("INSERT INTO schema_migrations ...", migration.version, migration.name, sha256(migration.sql))
 *     db.exec("COMMIT")
 *
 * Initial migration (001_initial_schema.sql) = LOCAL_REGISTRY_DDL above.
 *
 * Example future migration (002_add_source_hash.sql):
 *   ALTER TABLE skills ADD COLUMN source_hash TEXT;
 *   UPDATE schema_migrations SET ... (runner handles this automatically)
 */

/** Represents one pending or applied migration file */
export interface MigrationFile {
  /** Zero-padded version string, e.g. "001" */
  version: string;
  /** Snake_case description */
  name: string;
  /** Absolute path to .sql file */
  filePath: string;
  /** SHA-256 hex of file content */
  checksum: string;
  /** SQL content */
  sql: string;
}
