/**
 * Jest replaces `better-sqlite3` with this module so tests run without native bindings
 * (useful when `npm rebuild better-sqlite3` fails or install used `--ignore-scripts`).
 *
 * Uses Node's built-in `node:sqlite` when available (Node 22.5+); otherwise falls back
 * to the real `better-sqlite3` package.
 */

/* eslint-disable @typescript-eslint/no-require-imports -- runtime resolution of backends */

type StatementLike = {
  get(...params: unknown[]): unknown;
  all(...params: unknown[]): unknown[];
  run(...params: unknown[]): unknown;
};

type SqliteDb = {
  exec(sql: string): void;
  prepare(sql: string): StatementLike;
  close(): void;
};

function createNodeSqliteClass(): new (path: string) => {
  pragma(sql: string): void;
  prepare(sql: string): StatementLike;
  exec(sql: string): void;
  transaction<T extends unknown[]>(fn: (...args: T) => void): (...args: T) => void;
  close(): void;
} {
  const { DatabaseSync } = require('node:sqlite') as { DatabaseSync: new (path: string) => SqliteDb };

  return class Database {
    private readonly db: SqliteDb;

    constructor(path: string) {
      this.db = new DatabaseSync(path);
    }

    pragma(sql: string): void {
      this.db.exec(`PRAGMA ${sql}`);
    }

    prepare(sql: string): StatementLike {
      const stmt = this.db.prepare(sql);
      return {
        get: (...params: unknown[]) => (params.length > 0 ? stmt.get(...params) : stmt.get()),
        all: (...params: unknown[]) => (params.length > 0 ? stmt.all(...params) : stmt.all()),
        run: (...params: unknown[]) => (params.length > 0 ? stmt.run(...params) : stmt.run()),
      };
    }

    exec(sql: string): void {
      this.db.exec(sql);
    }

    transaction<T extends unknown[]>(fn: (...args: T) => void): (...args: T) => void {
      return (...args: T) => {
        this.db.exec('BEGIN');
        try {
          fn(...args);
          this.db.exec('COMMIT');
        } catch (err) {
          try {
            this.db.exec('ROLLBACK');
          } catch {
            /* ignore rollback errors */
          }
          throw err;
        }
      };
    }

    close(): void {
      this.db.close();
    }
  };
}

function resolveConstructor(): new (path: string) => unknown {
  const inJest = typeof process !== 'undefined' && process.env.JEST_WORKER_ID !== undefined;
  if (inJest) {
    try {
      require.resolve('node:sqlite');
      return createNodeSqliteClass();
    } catch {
      /* Node < 22.5: use native better-sqlite3 */
    }
  }
  return require('better-sqlite3');
}

const Database = resolveConstructor();
export default Database;
