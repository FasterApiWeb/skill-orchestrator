-- Migration: 003_discovery_cache
-- Tables for ranked discovery cache and skill snapshots (offline / fast path).

CREATE TABLE IF NOT EXISTS discovery_rank_cache (
  query_norm     TEXT    PRIMARY KEY,
  results_json   TEXT    NOT NULL,
  expires_at     TEXT    NOT NULL,
  cached_at      TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ','now'))
);

CREATE INDEX IF NOT EXISTS idx_discovery_rank_expires ON discovery_rank_cache (expires_at);

CREATE TABLE IF NOT EXISTS discovery_skill_snapshot (
  name_norm      TEXT    PRIMARY KEY,
  payload_json   TEXT    NOT NULL,
  updated_at     TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ','now'))
);

CREATE INDEX IF NOT EXISTS idx_discovery_snapshot_updated ON discovery_skill_snapshot (updated_at);
