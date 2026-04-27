import path from 'path';

import type Database from 'better-sqlite3';

import { openDatabase, runMigrations, migrationsDirectory } from '../db/migrate';

export class TokenMonitorStorage {
  readonly db: Database.Database;

  constructor(dbPath: string) {
    this.db = openDatabase(dbPath);
    runMigrations(this.db, migrationsDirectory());
    this.db.prepare('PRAGMA foreign_keys = ON').run();
  }

  close(): void {
    this.db.close();
  }

  insertSession(sessionId: string, baselineTokens = 0): void {
    this.db
      .prepare(`INSERT INTO token_sessions (id, baseline_tokens) VALUES (?, ?)`)
      .run(sessionId, baselineTokens);
  }

  endSession(sessionId: string): void {
    this.db
      .prepare(
        `UPDATE token_sessions SET ended_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE id = ?`,
      )
      .run(sessionId);
  }

  insertUsage(input: {
    sessionId: string;
    skillName: string;
    tokensIn: number;
    tokensOut: number;
    tokensSaved?: number;
    durationMs?: number;
  }): void {
    this.db
      .prepare(
        `INSERT INTO skill_usage (session_id, skill_name, tokens_in, tokens_out, tokens_saved, duration_ms)
         VALUES (@sessionId, @skillName, @tokensIn, @tokensOut, @tokensSaved, @durationMs)`,
      )
      .run({
        sessionId: input.sessionId,
        skillName: input.skillName,
        tokensIn: input.tokensIn,
        tokensOut: input.tokensOut,
        tokensSaved: input.tokensSaved ?? 0,
        durationMs: input.durationMs ?? null,
      });
  }

  aggregateSession(sessionId: string): {
    totalTokens: number;
    tokensSaved: number;
    breakdown: { skillName: string; tokensIn: number; tokensOut: number; calls: number }[];
  } {
    const rows = this.db
      .prepare(
        `SELECT skill_name,
                SUM(tokens_in) AS tin,
                SUM(tokens_out) AS tout,
                SUM(tokens_saved) AS tsaved,
                COUNT(*) AS calls
         FROM skill_usage WHERE session_id = ?
         GROUP BY skill_name`,
      )
      .all(sessionId) as {
      skill_name: string;
      tin: number;
      tout: number;
      tsaved: number;
      calls: number;
    }[];

    let totalTokens = 0;
    let tokensSaved = 0;
    const breakdown = rows.map((r) => {
      const sub = (r.tin ?? 0) + (r.tout ?? 0);
      totalTokens += sub;
      tokensSaved += r.tsaved ?? 0;
      return {
        skillName: r.skill_name,
        tokensIn: r.tin ?? 0,
        tokensOut: r.tout ?? 0,
        calls: r.calls,
      };
    });

    return { totalTokens, tokensSaved, breakdown };
  }

  aggregateHistorical(days: number): {
    totalSessions: number;
    totalTokens: number;
    tokensSaved: number;
    bySkill: { skillName: string; tokensIn: number; tokensOut: number; calls: number }[];
  } {
    const cutoff = new Date();
    cutoff.setUTCDate(cutoff.getUTCDate() - days);
    const cutoffIso = cutoff.toISOString();

    const sess = this.db
      .prepare(`SELECT COUNT(DISTINCT session_id) AS c FROM skill_usage WHERE timestamp >= ?`)
      .get(cutoffIso) as { c: number };

    const totals = this.db
      .prepare(
        `SELECT
            COALESCE(SUM(tokens_in + tokens_out), 0) AS tt,
            COALESCE(SUM(tokens_saved), 0) AS ts
         FROM skill_usage WHERE timestamp >= ?`,
      )
      .get(cutoffIso) as { tt: number; ts: number };

    const bySkill = this.db
      .prepare(
        `SELECT skill_name,
                SUM(tokens_in) AS tin,
                SUM(tokens_out) AS tout,
                COUNT(*) AS calls
         FROM skill_usage WHERE timestamp >= ?
         GROUP BY skill_name`,
      )
      .all(cutoffIso) as { skill_name: string; tin: number; tout: number; calls: number }[];

    return {
      totalSessions: sess.c,
      totalTokens: totals.tt,
      tokensSaved: totals.ts,
      bySkill: bySkill.map((r) => ({
        skillName: r.skill_name,
        tokensIn: r.tin ?? 0,
        tokensOut: r.tout ?? 0,
        calls: r.calls,
      })),
    };
  }
}

/** Default sidecar DB next to main orchestrator DB (caller chooses path). */
export function defaultTokenMonitorPath(mainDbPath: string): string {
  const dir = path.dirname(mainDbPath);
  return path.join(dir, 'token-monitor.sqlite');
}
