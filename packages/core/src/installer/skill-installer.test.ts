import { Volume } from 'memfs';

import { SkillInstaller } from './skill-installer';
import { POSIX_HOME, POSIX_WS, PKG, createMemfsDeps, minimalManifest, seedPackage, skillMdFrontmatter } from './__tests__/memfs-setup';

describe('SkillInstaller', () => {
  it('installTo delegates to claude-code adapter', async () => {
    const vol = new Volume();
    const deps = createMemfsDeps(vol);
    seedPackage(vol, skillMdFrontmatter('demo'));
    const installer = new SkillInstaller();
    const manifest = minimalManifest('demo');
    const results = await installer.installTo('claude-code', manifest, {
      packageRoot: PKG,
      workspaceRoot: POSIX_WS,
      homeDir: POSIX_HOME,
      deps,
    });
    expect(results[0]?.success).toBe(true);
    expect(vol.existsSync(`${POSIX_HOME}/.claude/skills/demo/SKILL.md`)).toBe(true);
  });
});
