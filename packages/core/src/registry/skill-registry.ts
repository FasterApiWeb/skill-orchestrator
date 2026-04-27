import type { Logger } from 'pino';
import type Database from 'better-sqlite3';

import type { InstallStatus, SkillRow, UsageEventType } from '../models/local-registry';
import type { RemoteSearchResult } from '../models/remote-registry';
import { openDatabase, runMigrations, migrationsDirectory } from '../db/migrate';
import type { UpsertSkillInput } from './skill-registry-types';

export interface SkillRegistryOptions {
  dbPath: string;
  log?: Logger;
}

/**
 * Local SQLite-backed registry of installed skills and search cache rows.
 */
export class SkillRegistry {
  private readonly db: Database.Database;

  constructor(opts: SkillRegistryOptions) {
    this.db = openDatabase(opts.dbPath);
    runMigrations(this.db, migrationsDirectory());
    opts.log?.debug({ dbPath: opts.dbPath }, 'registry.opened');
  }

  close(): void {
    this.db.close();
  }

  listInstalled(): SkillRow[] {
    return this.db.prepare('SELECT * FROM skills ORDER BY name ASC').all() as SkillRow[];
  }

  getByName(name: string): SkillRow | undefined {
    return this.db.prepare('SELECT * FROM skills WHERE name = ?').get(name) as SkillRow | undefined;
  }

  upsertSkill(row: UpsertSkillInput): number {
    const existing = this.getByName(row.name);
    if (existing) {
      this.db
        .prepare(
          `UPDATE skills SET
            version = @version,
            category = @category,
            install_path = @install_path,
            manifest_json = @manifest_json,
            checksum = @checksum,
            enabled = @enabled,
            status = @status,
            last_used_at = @last_used_at,
            granted_permissions_json = @granted_permissions_json,
            install_target = @install_target
          WHERE name = @name`,
        )
        .run(row);
      return existing.id;
    }
    const res = this.db
      .prepare(
        `INSERT INTO skills (
          name, version, category, install_path, manifest_json, checksum, enabled, status,
          installed_at, updated_at, last_used_at, granted_permissions_json, install_target
        ) VALUES (
          @name, @version, @category, @install_path, @manifest_json, @checksum, @enabled, @status,
          @installed_at, @updated_at, @last_used_at, @granted_permissions_json, @install_target
        )`,
      )
      .run(row);
    return Number(res.lastInsertRowid);
  }

  setStatus(name: string, status: InstallStatus): void {
    this.db.prepare('UPDATE skills SET status = ? WHERE name = ?').run(status, name);
  }

  recordInstallationEvent(input: {
    skillId: number;
    version: string;
    event: 'install' | 'update' | 'uninstall' | 'enable' | 'disable';
    previousVersion: string | null;
    source: string;
    userInitiated: boolean;
    errorMessage: string | null;
  }): void {
    this.db
      .prepare(
        `INSERT INTO installations (skill_id, version, event, previous_version, source, user_initiated, error_message)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        input.skillId,
        input.version,
        input.event,
        input.previousVersion,
        input.source,
        input.userInitiated ? 1 : 0,
        input.errorMessage,
      );
  }

  cacheSearchResult(query: string, result: RemoteSearchResult, registryUrl: string, expiresAtIso: string): void {
    this.db
      .prepare(
        `INSERT INTO search_cache (query, results_json, total_count, expires_at, registry_url)
         VALUES (?, ?, ?, ?, ?)
         ON CONFLICT(query) DO UPDATE SET
           results_json = excluded.results_json,
           total_count = excluded.total_count,
           cached_at = strftime('%Y-%m-%dT%H:%M:%SZ','now'),
           expires_at = excluded.expires_at,
           registry_url = excluded.registry_url`,
      )
      .run(query, JSON.stringify(result), result.totalCount, expiresAtIso, registryUrl);
  }

  getCachedSearch(query: string): RemoteSearchResult | null {
    const row = this.db.prepare('SELECT results_json, expires_at FROM search_cache WHERE query = ?').get(query) as
      | { results_json: string; expires_at: string }
      | undefined;
    if (!row) return null;
    if (Date.parse(row.expires_at) < Date.now()) return null;
    return JSON.parse(row.results_json) as RemoteSearchResult;
  }

  recordUsage(input: {
    skillId: number;
    eventType: UsageEventType;
    triggerSource: string | null;
    durationMs: number | null;
    success: boolean;
    errorCode: string | null;
    context: Record<string, unknown> | null;
  }): void {
    this.db
      .prepare(
        `INSERT INTO usage_logs (skill_id, event_type, trigger_source, duration_ms, success, error_code, context_json)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        input.skillId,
        input.eventType,
        input.triggerSource,
        input.durationMs,
        input.success ? 1 : 0,
        input.errorCode,
        input.context ? JSON.stringify(input.context) : null,
      );
  }
}
