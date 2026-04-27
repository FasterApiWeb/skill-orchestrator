-- Migration: 001_initial_schema
-- Applied by: schema_migrations runner
-- Description: Create all initial tables, indexes, and triggers
-- Idempotent: all statements use IF NOT EXISTS guards

-- ─── skills ──────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS skills (
  id                       INTEGER  PRIMARY KEY AUTOINCREMENT,
  name                     TEXT     NOT NULL UNIQUE,
  version                  TEXT     NOT NULL,
  category                 TEXT     NOT NULL,
  install_path             TEXT     NOT NULL,
  manifest_json            TEXT     NOT NULL,
  checksum                 TEXT     NOT NULL,
  enabled                  INTEGER  NOT NULL DEFAULT 1,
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

CREATE INDEX IF NOT EXISTS idx_skills_name     ON skills (name);
CREATE INDEX IF NOT EXISTS idx_skills_category ON skills (category);
CREATE INDEX IF NOT EXISTS idx_skills_status   ON skills (status);
CREATE INDEX IF NOT EXISTS idx_skills_enabled  ON skills (enabled);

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
  user_initiated   INTEGER  NOT NULL DEFAULT 1,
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
  success        INTEGER  NOT NULL DEFAULT 1,
  error_code     TEXT,
  context_json   TEXT,
  created_at     TEXT     NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ','now'))
);

CREATE INDEX IF NOT EXISTS idx_usage_skill_id      ON usage_logs (skill_id);
CREATE INDEX IF NOT EXISTS idx_usage_event_type    ON usage_logs (event_type);
CREATE INDEX IF NOT EXISTS idx_usage_created       ON usage_logs (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_usage_skill_created ON usage_logs (skill_id, created_at DESC);

-- ─── search_cache ─────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS search_cache (
  query          TEXT    PRIMARY KEY,
  results_json   TEXT    NOT NULL,
  total_count    INTEGER NOT NULL DEFAULT 0,
  cached_at      TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ','now')),
  expires_at     TEXT    NOT NULL,
  registry_url   TEXT    NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_cache_expires ON search_cache (expires_at);

-- ─── schema_migrations ───────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS schema_migrations (
  version     TEXT    PRIMARY KEY,
  name        TEXT    NOT NULL,
  applied_at  TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ','now')),
  checksum    TEXT    NOT NULL
);
