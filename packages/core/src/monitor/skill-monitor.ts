import type { Logger } from 'pino';

import type { SkillRegistry } from '../registry/skill-registry';

export interface ExecutionRecord {
  skillName: string;
  durationMs: number;
  success: boolean;
  tokensSaved?: number;
}

/**
 * Bridges high-level execution records into registry usage logs and structured logs.
 */
export class SkillMonitor {
  constructor(
    private readonly registry: SkillRegistry,
    private readonly log?: Logger,
  ) {}

  async recordExecution(record: ExecutionRecord): Promise<void> {
    const skill = this.registry.getByName(record.skillName);
    if (!skill) {
      this.log?.warn({ skill: record.skillName }, 'monitor.skill.missing');
      return;
    }
    this.registry.recordUsage({
      skillId: skill.id,
      eventType: 'invoke',
      triggerSource: 'manual',
      durationMs: record.durationMs,
      success: record.success,
      errorCode: record.success ? null : 'invoke_failed',
      context: record.tokensSaved !== undefined ? { tokensSaved: record.tokensSaved } : null,
    });
    this.log?.info(
      { skill: record.skillName, durationMs: record.durationMs, success: record.success },
      'monitor.execution',
    );
  }
}
