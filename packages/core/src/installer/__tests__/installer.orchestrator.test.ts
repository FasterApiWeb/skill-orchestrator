import { Volume } from 'memfs';

import { installSkill, listInstalled, uninstallSkill } from '../installer';
import { POSIX_HOME, POSIX_WS, PKG, createMemfsDeps, minimalManifest, skillMdFrontmatter } from './memfs-setup';

describe('installSkill orchestrator', () => {
  it('installs to explicit platforms', async () => {
    const vol = new Volume();
    const deps = createMemfsDeps(vol);
    vol.mkdirSync(PKG, { recursive: true });
    vol.writeFileSync(`${PKG}/SKILL.md`, skillMdFrontmatter('orch'), 'utf8');
    const manifest = minimalManifest('orch');
    const results = await installSkill(manifest, {
      packageRoot: PKG,
      workspaceRoot: POSIX_WS,
      homeDir: POSIX_HOME,
      platforms: ['claude-code'],
      deps,
    });
    expect(results.every((r) => r.success)).toBe(true);
    expect(vol.existsSync(`${POSIX_HOME}/.claude/skills/orch/SKILL.md`)).toBe(true);
  });

  it('returns validation errors for all targets when package invalid', async () => {
    const vol = new Volume();
    const deps = createMemfsDeps(vol);
    vol.mkdirSync(POSIX_WS, { recursive: true });
    vol.mkdirSync(PKG, { recursive: true });
    const results = await installSkill(minimalManifest('bad'), {
      packageRoot: PKG,
      platforms: ['claude-code', 'vscode'],
      workspaceRoot: POSIX_WS,
      homeDir: POSIX_HOME,
      deps,
    });
    expect(results.length).toBe(2);
    expect(results.every((r) => !r.success)).toBe(true);
  });
});

describe('listInstalled / uninstallSkill', () => {
  it('lists and uninstalls', async () => {
    const vol = new Volume();
    const deps = createMemfsDeps(vol);
    vol.mkdirSync(`${POSIX_HOME}/.claude/skills/t`, { recursive: true });
    vol.writeFileSync(`${POSIX_HOME}/.claude/skills/t/SKILL.md`, 'x', 'utf8');
    const all = await listInstalled(undefined, { workspaceRoot: POSIX_WS, homeDir: POSIX_HOME, deps });
    expect(all.some((x) => x.name === 't')).toBe(true);
    await uninstallSkill('t', { platforms: ['claude-code'], workspaceRoot: POSIX_WS, homeDir: POSIX_HOME, deps });
    expect(vol.existsSync(`${POSIX_HOME}/.claude/skills/t`)).toBe(false);
  });
});
