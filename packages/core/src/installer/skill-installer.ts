import type { Logger } from 'pino';

import type { SkillManifest } from '../models/skill-manifest';

import { getSkillPlatformAdapter, listSkillPlatformAdapters } from './adapter-registry';
import { installSkill as installSkillCore } from './installer';
import type { InstallOptions, InstallResult } from './installer-types';
import type { PlatformAdapterId } from './platform-adapter';

/**
 * Facade for CLI: wraps {@link installSkill} and adapter lookup.
 */
export class SkillInstaller {
  constructor(private readonly log?: Logger) {}

  getAdapter(id: PlatformAdapterId): ReturnType<typeof getSkillPlatformAdapter> {
    return getSkillPlatformAdapter(id);
  }

  listAdapters(): PlatformAdapterId[] {
    return listSkillPlatformAdapters().map((a) => a.id);
  }

  /**
   * Installs to exactly one platform adapter.
   */
  async installTo(
    adapterId: PlatformAdapterId,
    manifest: SkillManifest,
    options: Omit<InstallOptions, 'platforms'>,
  ): Promise<InstallResult[]> {
    this.log?.info({ adapter: adapterId, skill: manifest.name }, 'SkillInstaller.installTo');
    return installSkillCore(manifest, { ...options, platforms: [adapterId] });
  }
}
