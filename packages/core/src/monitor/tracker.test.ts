import fs from 'fs';
import os from 'os';
import path from 'path';

import { TokenMonitorStorage } from './storage';
import { TokenUsageTracker } from './tracker';

describe('TokenUsageTracker', () => {
  let dbPath: string;
  let storage: TokenMonitorStorage;
  let tracker: TokenUsageTracker;

  beforeEach(() => {
    dbPath = path.join(
      os.tmpdir(),
      `trk-${Date.now()}-${Math.random().toString(36).slice(2)}.sqlite`,
    );
    storage = new TokenMonitorStorage(dbPath);
    tracker = new TokenUsageTracker(storage);
  });

  afterEach(() => {
    storage.close();
    try {
      fs.unlinkSync(dbPath);
    } catch {
      /* ignore */
    }
  });

  it('startSession returns id and report sums usage', () => {
    const sid = tracker.startSession(500);
    tracker.trackSkillUsage(sid, 'skill-a', 100, 160);
    tracker.trackSkillUsage(sid, 'caveman-summarizer', 160, 200, 20, 10);
    const rep = tracker.getSessionReport(sid);
    expect(rep.sessionId).toBe(sid);
    expect(rep.totalTokens).toBeGreaterThan(0);
    expect(rep.skillBreakdown.length).toBe(2);
    expect(rep.tokensSaved).toBeGreaterThanOrEqual(10);
    expect(rep.savingsPercent).toBeGreaterThanOrEqual(0);
  });

  it('getHistoricalReport aggregates by day window', () => {
    const sid = tracker.startSession();
    tracker.trackSkillUsage(sid, 'x', 0, 50);
    const h = tracker.getHistoricalReport(30);
    expect(h.days).toBe(30);
    expect(h.totalTokens).toBeGreaterThan(0);
    expect(h.bySkill.some((b) => b.skillName === 'x')).toBe(true);
  });

  it('honors explicit tokensSavedHint', () => {
    const sid = tracker.startSession();
    tracker.trackSkillUsage(sid, 'plain', 0, 100, 5, 42);
    const rep = tracker.getSessionReport(sid);
    expect(rep.tokensSaved).toBeGreaterThanOrEqual(42);
  });

  it('endSession marks row', () => {
    const sid = tracker.startSession();
    tracker.endSession(sid);
    const row = storage.db.prepare('SELECT ended_at FROM token_sessions WHERE id = ?').get(sid) as {
      ended_at: string | null;
    };
    expect(row.ended_at).toBeTruthy();
  });
});
