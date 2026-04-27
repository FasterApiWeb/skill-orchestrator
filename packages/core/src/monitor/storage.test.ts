import fs from 'fs';
import os from 'os';
import path from 'path';

import { TokenMonitorStorage } from './storage';
import { TokenUsageTracker } from './tracker';

describe('TokenMonitorStorage', () => {
  let dbPath: string;
  let storage: TokenMonitorStorage;

  beforeEach(() => {
    dbPath = path.join(
      os.tmpdir(),
      `tokmon-${Date.now()}-${Math.random().toString(36).slice(2)}.sqlite`,
    );
    storage = new TokenMonitorStorage(dbPath);
  });

  afterEach(() => {
    storage.close();
    try {
      fs.unlinkSync(dbPath);
    } catch {
      /* ignore */
    }
  });

  it('aggregates session totals', () => {
    const tr = new TokenUsageTracker(storage);
    const sid = tr.startSession(1000);
    tr.trackSkillUsage(sid, 'alpha', 100, 200, 10);
    tr.trackSkillUsage(sid, 'alpha', 200, 350, 5);
    const agg = storage.aggregateSession(sid);
    expect(agg.breakdown.length).toBe(1);
    expect(agg.totalTokens).toBeGreaterThan(0);
  });

  it('aggregates historical window', () => {
    const tr = new TokenUsageTracker(storage);
    const sid = tr.startSession();
    tr.trackSkillUsage(sid, 'beta', 0, 100);
    const hist = storage.aggregateHistorical(7);
    expect(hist.totalSessions).toBeGreaterThanOrEqual(1);
    expect(hist.totalTokens).toBeGreaterThan(0);
  });

  it('historical aggregate tolerates empty usage', () => {
    const hist = storage.aggregateHistorical(1);
    expect(hist.totalTokens).toBe(0);
    expect(hist.totalSessions).toBe(0);
  });
});
