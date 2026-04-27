import fs from 'fs';
import os from 'os';
import path from 'path';

import { SkillRegistry } from '../registry/skill-registry';
import { SkillMonitor } from './skill-monitor';

describe('SkillMonitor', () => {
  it('records execution when skill exists', async () => {
    const tmp = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'so-mon-')), 'db.sqlite');
    const registry = new SkillRegistry({ dbPath: tmp });
    const now = new Date().toISOString();
    const id = registry.upsertSkill({
      name: 'mon',
      version: '1.0.0',
      category: 'utility',
      install_path: '/tmp',
      manifest_json: '{}',
      checksum: 'c',
      enabled: 1,
      status: 'installed',
      installed_at: now,
      updated_at: now,
      last_used_at: null,
      granted_permissions_json: '[]',
      install_target: 'vscode',
    });
    const monitor = new SkillMonitor(registry);
    await monitor.recordExecution({
      skillName: 'mon',
      durationMs: 5,
      success: true,
      tokensSaved: 3,
    });
    const logs = registry.listInstalled().find((r) => r.id === id);
    expect(logs?.name).toBe('mon');
    registry.close();
  });

  it('warns when skill missing', async () => {
    const tmp = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'so-mon-')), 'db.sqlite');
    const registry = new SkillRegistry({ dbPath: tmp });
    const warn = jest.fn();
    const monitor = new SkillMonitor(registry, { warn } as never);
    await monitor.recordExecution({ skillName: 'nope', durationMs: 1, success: false });
    expect(warn).toHaveBeenCalled();
    registry.close();
  });
});
