-- Migration: 002_add_install_target
-- Adds platform adapter target for fast filtering (offline registry queries).

ALTER TABLE skills ADD COLUMN install_target TEXT NOT NULL DEFAULT 'unknown';

CREATE INDEX IF NOT EXISTS idx_skills_install_target ON skills (install_target);
