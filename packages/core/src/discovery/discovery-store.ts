import type Database from 'better-sqlite3';

import type { RankedSkillResult, SkillSearchResult } from './models';

const TTL_MS = 24 * 60 * 60 * 1000;

function normalizeQuery(q: string): string {
  return q.trim().toLowerCase().replace(/\s+/g, ' ');
}

/**
 * SQLite persistence for discovery rank cache (24h) and skill snapshots (offline search).
 */
export class DiscoverySqliteStore {
  constructor(private readonly db: Database.Database) {}

  getRankedCache(query: string): RankedSkillResult[] | null {
    const key = normalizeQuery(query);
    const row = this.db
      .prepare('SELECT results_json, expires_at FROM discovery_rank_cache WHERE query_norm = ?')
      .get(key) as { results_json: string; expires_at: string } | undefined;
    if (!row) return null;
    if (Date.parse(row.expires_at) < Date.now()) return null;
    try {
      return JSON.parse(row.results_json) as RankedSkillResult[];
    } catch {
      return null;
    }
  }

  setRankedCache(query: string, results: RankedSkillResult[]): void {
    const key = normalizeQuery(query);
    const expires = new Date(Date.now() + TTL_MS).toISOString();
    const now = new Date().toISOString();
    this.db
      .prepare(
        `INSERT INTO discovery_rank_cache (query_norm, results_json, expires_at, cached_at)
         VALUES (?, ?, ?, ?)
         ON CONFLICT(query_norm) DO UPDATE SET
           results_json = excluded.results_json,
           expires_at = excluded.expires_at,
           cached_at = excluded.cached_at`,
      )
      .run(key, JSON.stringify(results), expires, now);
  }

  searchSnapshots(needle: string): SkillSearchResult[] {
    const n = needle.trim().toLowerCase();
    if (!n) return [];
    const like = `%${n.replace(/%/g, '\\%').replace(/_/g, '\\_')}%`;
    const rows = this.db
      .prepare(
        `SELECT payload_json FROM discovery_skill_snapshot
         WHERE name_norm LIKE ? ESCAPE '\\' OR lower(payload_json) LIKE ? ESCAPE '\\'`,
      )
      .all(like, like) as { payload_json: string }[];
    const out: SkillSearchResult[] = [];
    for (const r of rows) {
      try {
        out.push(JSON.parse(r.payload_json) as SkillSearchResult);
      } catch {
        /* skip malformed */
      }
    }
    return out;
  }

  upsertSnapshots(skills: SkillSearchResult[]): void {
    const stmt = this.db.prepare(
      `INSERT INTO discovery_skill_snapshot (name_norm, payload_json, updated_at)
       VALUES (?, ?, ?)
       ON CONFLICT(name_norm) DO UPDATE SET
         payload_json = excluded.payload_json,
         updated_at = excluded.updated_at`,
    );
    const run = this.db.transaction((items: SkillSearchResult[]) => {
      const now = new Date().toISOString();
      for (const s of items) {
        const key = s.name.trim().toLowerCase();
        stmt.run(key, JSON.stringify(s), now);
      }
    });
    run(skills);
  }
}
