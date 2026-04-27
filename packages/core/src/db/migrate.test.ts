import fs from 'fs';
import os from 'os';
import path from 'path';

import { listMigrations, openDatabase, runMigrations } from './migrate';

describe('migrate', () => {
  it('lists migrations in order', () => {
    const dir = path.join(__dirname, '..', '..', 'migrations');
    const ms = listMigrations(dir);
    expect(ms[0]?.version).toBe('001');
    expect(ms[1]?.version).toBe('002');
    expect(ms[2]?.version).toBe('003');
    expect(ms[3]?.version).toBe('004');
  });

  it('applies migrations idempotently', () => {
    const tmp = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'so-')), 'db.sqlite');
    const db = openDatabase(tmp);
    const dir = path.join(__dirname, '..', '..', 'migrations');
    runMigrations(db, dir);
    runMigrations(db, dir);
    const row = db.prepare('SELECT COUNT(*) AS c FROM schema_migrations').get() as { c: number };
    expect(row.c).toBe(4);
    db.close();
  });
});
