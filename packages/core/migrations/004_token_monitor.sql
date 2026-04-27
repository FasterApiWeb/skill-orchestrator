-- Token usage monitoring (sessions + per-skill usage rows)

CREATE TABLE IF NOT EXISTS token_sessions (
  id         TEXT    PRIMARY KEY,
  started_at TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ','now')),
  ended_at   TEXT,
  baseline_tokens INTEGER NOT NULL DEFAULT 0
);

CREATE INDEX IF NOT EXISTS idx_token_sessions_started ON token_sessions (started_at);

CREATE TABLE IF NOT EXISTS skill_usage (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  session_id   TEXT    NOT NULL,
  skill_name   TEXT    NOT NULL,
  tokens_in    INTEGER NOT NULL,
  tokens_out   INTEGER NOT NULL,
  tokens_saved INTEGER NOT NULL DEFAULT 0,
  timestamp    TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ','now')),
  duration_ms  INTEGER,
  FOREIGN KEY (session_id) REFERENCES token_sessions(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_skill_usage_session ON skill_usage (session_id);
CREATE INDEX IF NOT EXISTS idx_skill_usage_skill ON skill_usage (skill_name);
CREATE INDEX IF NOT EXISTS idx_skill_usage_ts ON skill_usage (timestamp);
