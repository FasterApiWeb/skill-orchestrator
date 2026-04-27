// `Volume` is required as a value for `InstanceType<typeof Volume>` parameter typing.
// eslint-disable-next-line @typescript-eslint/consistent-type-imports -- typeof Volume
import { createFsFromVolume, Volume } from 'memfs';
import path from 'path';

import type { SkillManifest } from '../../models/skill-manifest';
import type { InstallerDeps } from '../installer-deps';

export const POSIX_HOME = '/home/tester';
export const POSIX_WS = '/workspace';
export const PKG = '/pkg';

export function minimalManifest(name: string): SkillManifest {
  return {
    name,
    version: '1.0.0',
    description: 'Test skill description text here.',
    author: { name: 'Tester' },
    license: 'MIT',
    category: 'utility',
  };
}

export function skillMdFrontmatter(name: string): string {
  return `---
name: ${name}
description: Test skill description text here.
---
# ${name}\n`;
}

export function createMemfsDeps(
  vol: InstanceType<typeof Volume>,
  opts?: { env?: NodeJS.ProcessEnv; which?: Record<string, string | null> },
): InstallerDeps {
  const fs = createFsFromVolume(vol);
  const whichMap = opts?.which ?? {};
  return {
    fs: fs as unknown as InstallerDeps['fs'],
    path: path.posix,
    homedir: () => POSIX_HOME,
    cwd: () => POSIX_WS,
    env: { ...process.env, ...opts?.env },
    which: async (cmd: string) => {
      if (cmd in whichMap) return whichMap[cmd] ?? null;
      return null;
    },
    stdout: { write: jest.fn() },
  };
}

export function seedPackage(
  vol: InstanceType<typeof Volume>,
  md: string,
  extra?: Record<string, string>,
): void {
  vol.mkdirSync(POSIX_WS, { recursive: true });
  vol.mkdirSync(PKG, { recursive: true });
  vol.writeFileSync(path.posix.join(PKG, 'SKILL.md'), md, 'utf8');
  if (extra) {
    for (const [rel, content] of Object.entries(extra)) {
      const p = path.posix.join(PKG, rel);
      vol.mkdirSync(path.posix.dirname(p), { recursive: true });
      vol.writeFileSync(p, content, 'utf8');
    }
  }
}

export function paths() {
  return {
    packageRoot: PKG,
    workspaceRoot: POSIX_WS,
    homeDir: POSIX_HOME,
  };
}
