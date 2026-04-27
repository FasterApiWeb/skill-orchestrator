import { randomUUID } from 'crypto';

import type { TokenMonitorStorage } from './storage';

export type SessionId = string;

export interface SessionReport {
  sessionId: SessionId;
  totalTokens: number;
  tokensSaved: number;
  savingsPercent: number;
  skillBreakdown: { skillName: string; tokensIn: number; tokensOut: number; calls: number }[];
}

export interface HistoricalReport {
  days: number;
  totalSessions: number;
  totalTokens: number;
  tokensSaved: number;
  savingsPercent: number;
  bySkill: { skillName: string; tokensIn: number; tokensOut: number; calls: number }[];
}

/**
 * Session-scoped token accounting with SQLite persistence.
 */
export class TokenUsageTracker {
  constructor(private readonly storage: TokenMonitorStorage) {}

  /** Opens a new monitoring session (persisted). */
  startSession(baselineTokens = 0): SessionId {
    const id = randomUUID();
    this.storage.insertSession(id, baselineTokens);
    return id;
  }

  endSession(sessionId: SessionId): void {
    this.storage.endSession(sessionId);
  }

  /**
   * Records usage for one skill invocation.
   * `tokensBefore` / `tokensAfter` are cumulative meter readings; delta is split across in/out.
   */
  trackSkillUsage(
    sessionId: SessionId,
    skillName: string,
    tokensBefore: number,
    tokensAfter: number,
    durationMs?: number,
    tokensSavedHint?: number,
  ): void {
    const delta = Math.max(0, tokensAfter - tokensBefore);
    const tokensIn = Math.round(delta * 0.4);
    const tokensOut = Math.max(0, delta - tokensIn);
    let saved = tokensSavedHint ?? 0;
    if (saved === 0 && /caveman|summar/i.test(skillName)) {
      saved = Math.round(delta * 0.15);
    }
    this.storage.insertUsage({
      sessionId,
      skillName,
      tokensIn,
      tokensOut,
      tokensSaved: saved,
      durationMs,
    });
  }

  getSessionReport(sessionId: SessionId): SessionReport {
    const agg = this.storage.aggregateSession(sessionId);
    const denom = agg.totalTokens + agg.tokensSaved;
    const savingsPercent = denom > 0 ? (agg.tokensSaved / denom) * 100 : 0;
    return {
      sessionId,
      totalTokens: agg.totalTokens,
      tokensSaved: agg.tokensSaved,
      savingsPercent: Math.round(savingsPercent * 100) / 100,
      skillBreakdown: agg.breakdown,
    };
  }

  getHistoricalReport(days = 7): HistoricalReport {
    const h = this.storage.aggregateHistorical(days);
    const denom = h.totalTokens + h.tokensSaved;
    const savingsPercent = denom > 0 ? (h.tokensSaved / denom) * 100 : 0;
    return {
      days,
      totalSessions: h.totalSessions,
      totalTokens: h.totalTokens,
      tokensSaved: h.tokensSaved,
      savingsPercent: Math.round(savingsPercent * 100) / 100,
      bySkill: h.bySkill,
    };
  }
}
