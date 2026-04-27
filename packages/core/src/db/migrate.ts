import { createHash } from 'crypto';
import { readdirSync, readFileSync } from 'fs';
import path from 'path';

import Database from 'better-sqlite3';

import { MigrationError } from '../errors';

export interface MigrationInfo {
  version: string;
  name: string;
  checksum: string;
  sql: string;
}

function sha256(content: string): string {
  return createHash('sha256').update(content, 'utf8').digest('hex');
}

const FILE_RE = /^(\d{3})_(.+)\.sql$/;

export function listMigrations(migrationsDir: string): MigrationInfo[] {
  const files = readdirSync(migrationsDir)
    .filter((f) => FILE_RE.test(f))
    .sort();
  return files.map((file) => {
    const match = FILE_RE.exec(file);
    if (!match) throw new MigrationError(`Invalid migration filename: ${file}`);
    const [, version, rawName] = match;
    const full = path.join(migrationsDir, file);
    const sql = readFileSync(full, 'utf8');
    return { version, name: rawName, checksum: sha256(sql), sql };
  });
}

export function openDatabase(filePath: string): Database.Database {
  const db = new Database(filePath);
  db.pragma('journal_mode = WAL');
  db.pragma('foreign_keys = ON');
  db.pragma('synchronous = NORMAL');
  return db;
}

function migrationsTableExists(db: Database.Database): boolean {
  const row = db
    .prepare(`SELECT 1 AS ok FROM sqlite_master WHERE type = 'table' AND name = 'schema_migrations'`)
    .get() as { ok: number } | undefined;
  return Boolean(row);
}

/**
 * Applies pending SQL migrations in lexical version order with checksum tracking.
 */
export function runMigrations(db: Database.Database, migrationsDir: string): void {
  const pending = listMigrations(migrationsDir);
  const applied = new Map<string, string>();
  if (migrationsTableExists(db)) {
    const rows = db.prepare('SELECT version, checksum FROM schema_migrations').all() as {
      version: string;
      checksum: string;
    }[];
    rows.forEach((r) => applied.set(r.version, r.checksum));
  }

  pending.forEach((m) => {
    const existing = applied.get(m.version);
    if (existing) {
      if (existing !== m.checksum) {
        throw new MigrationError(`Migration checksum mismatch for ${m.version}`, {
          version: m.version,
        });
      }
      return;
    }

    const run = db.transaction(() => {
      db.exec(m.sql);
      db.prepare('INSERT INTO schema_migrations (version, name, checksum) VALUES (?, ?, ?)').run(
        m.version,
        m.name,
        m.checksum,
      );
    });
    run();
    applied.set(m.version, m.checksum);
  });
}

export function migrationsDirectory(): string {
  return path.join(__dirname, '..', '..', 'migrations');
}
