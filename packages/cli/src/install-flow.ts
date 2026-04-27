import fs from 'fs/promises';
import path from 'path';

import type { InstallResult, PlatformAdapterId, SkillManifest } from '@skill-orchestrator/core';
import { installSkill, parseSkillManifestJson } from '@skill-orchestrator/core';

export async function readManifestFromPackage(packageRoot: string): Promise<SkillManifest> {
  const raw = await fs.readFile(path.join(packageRoot, 'skill.json'), 'utf8');
  return parseSkillManifestJson(JSON.parse(raw) as unknown);
}

export async function installFromPackageRoot(input: {
  packageRoot: string;
  workspaceRoot: string;
  homeDir: string;
  platforms?: PlatformAdapterId[];
  dryRun?: boolean;
  vscodeTarget?: 'workspace' | 'global';
  skipValidation?: boolean;
}): Promise<InstallResult[]> {
  const manifest = await readManifestFromPackage(input.packageRoot);
  return installSkill(manifest, {
    packageRoot: input.packageRoot,
    workspaceRoot: input.workspaceRoot,
    homeDir: input.homeDir,
    platforms: input.platforms,
    dryRun: input.dryRun,
    vscodeTarget: input.vscodeTarget,
    skipValidation: input.skipValidation,
  });
}
