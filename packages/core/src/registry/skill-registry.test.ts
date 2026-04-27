import fs from 'fs';
import os from 'os';
import path from 'path';

import type { RemoteSearchResult } from '../models/remote-registry';
import { SkillRegistry } from './skill-registry';

describe('SkillRegistry', () => {
  it('persists skills and cache', () => {
    const tmp = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'so-reg-')), 'db.sqlite');
    const registry = new SkillRegistry({ dbPath: tmp });
    try {
      const now = new Date().toISOString();
      const id = registry.upsertSkill({
        name: 'alpha',
        version: '1.0.0',
        category: 'utility',
        install_path: '/tmp',
        manifest_json: '{}',
        checksum: 'abc',
        enabled: 1,
        status: 'installed',
        installed_at: now,
        updated_at: now,
        last_used_at: null,
        granted_permissions_json: '[]',
        install_target: 'cursor',
      });
      expect(id).toBeGreaterThan(0);
      registry.recordInstallationEvent({
        skillId: id,
        version: '1.0.0',
        event: 'install',
        previousVersion: null,
        source: 'test',
        userInitiated: true,
        errorMessage: null,
      });
      const search: RemoteSearchResult = {
        query: 'q',
        items: [],
        totalCount: 0,
        page: 1,
        pageSize: 10,
        generatedAt: now,
        registryUrl: 'http://example.com',
      };
      registry.cacheSearchResult('q', search, 'http://example.com', new Date(Date.now() + 60_000).toISOString());
      expect(registry.getCachedSearch('q')).not.toBeNull();
      registry.recordUsage({
        skillId: id,
        eventType: 'invoke',
        triggerSource: 'manual',
        durationMs: 12,
        success: true,
        errorCode: null,
        context: { x: 1 },
      });
      expect(registry.listInstalled()).toHaveLength(1);
    } finally {
      registry.close();
    }
  });
});
