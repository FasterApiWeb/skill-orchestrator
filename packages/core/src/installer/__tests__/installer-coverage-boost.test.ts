import { Volume } from 'memfs';

import { detectPlatforms } from '../detector';
import { defaultWhich } from '../installer-deps';
import { installSkill, listInstalled, uninstallSkill } from '../installer';
import type { PlatformAdapterId } from '../platform-adapter';
import { SkillInstaller } from '../skill-installer';
import { VsCodeAdapter } from '../adapters/vscode-adapter';
import { WindsurfAdapter } from '../adapters/windsurf-adapter';
import {
  POSIX_HOME,
  POSIX_WS,
  PKG,
  createMemfsDeps,
  minimalManifest,
  paths,
  seedPackage,
  skillMdFrontmatter,
} from './memfs-setup';

describe('defaultWhich', () => {
  it('returns null for a command that does not exist', async () => {
    expect(await defaultWhich('__no_such_command_skill_orchestrator__')).toBeNull();
  });
});

describe('installSkill edge cases', () => {
  it('broadcasts validation errors to detected platforms when none explicitly set', async () => {
    const vol = new Volume();
    vol.mkdirSync(`${POSIX_HOME}/.claude`, { recursive: true });
    const deps = createMemfsDeps(vol);
    vol.mkdirSync(POSIX_WS, { recursive: true });
    vol.mkdirSync(PKG, { recursive: true });
    const r = await installSkill(minimalManifest('badpkg'), {
      packageRoot: PKG,
      workspaceRoot: POSIX_WS,
      homeDir: POSIX_HOME,
      deps,
    });
    expect(r.some((x) => x.platform === 'claude-code' && x.success === false)).toBe(true);
  });

  it('returns adapter error for unknown platform id', async () => {
    const vol = new Volume();
    const deps = createMemfsDeps(vol);
    vol.mkdirSync(POSIX_WS, { recursive: true });
    vol.mkdirSync(PKG, { recursive: true });
    vol.writeFileSync(`${PKG}/SKILL.md`, skillMdFrontmatter('z'), 'utf8');
    const r = await installSkill(minimalManifest('z'), {
      packageRoot: PKG,
      platforms: ['not-a-real-adapter' as PlatformAdapterId],
      workspaceRoot: POSIX_WS,
      homeDir: POSIX_HOME,
      deps,
    });
    expect(r[0]?.success).toBe(false);
    expect(r[0]?.error).toBeDefined();
  });

  it('returns [] when auto-detect finds no platforms', async () => {
    const vol = new Volume();
    const deps = createMemfsDeps(vol, { which: {} });
    vol.mkdirSync(POSIX_WS, { recursive: true });
    vol.mkdirSync(PKG, { recursive: true });
    vol.writeFileSync(`${PKG}/SKILL.md`, skillMdFrontmatter('solo'), 'utf8');
    const r = await installSkill(minimalManifest('solo'), {
      packageRoot: PKG,
      workspaceRoot: POSIX_WS,
      homeDir: POSIX_HOME,
      deps,
    });
    expect(r).toEqual([]);
  });

  it('listInstalled for single platform', async () => {
    const vol = new Volume();
    const deps = createMemfsDeps(vol);
    vol.mkdirSync(`${POSIX_WS}/.vscode/skills/q`, { recursive: true });
    vol.writeFileSync(`${POSIX_WS}/.vscode/skills/q/SKILL.md`, 'x', 'utf8');
    const rows = await listInstalled('vscode', { workspaceRoot: POSIX_WS, homeDir: POSIX_HOME, deps });
    expect(rows.some((x) => x.name === 'q')).toBe(true);
  });

  it('uninstallSkill catches unknown platform', async () => {
    const r = await uninstallSkill('x', {
      platforms: ['bad-id' as PlatformAdapterId],
      workspaceRoot: POSIX_WS,
      homeDir: POSIX_HOME,
      deps: createMemfsDeps(new Volume()),
    });
    expect(r[0]?.success).toBe(false);
  });

  it('uninstallSkill dryRun', async () => {
    const vol = new Volume();
    const deps = createMemfsDeps(vol);
    vol.mkdirSync(`${POSIX_HOME}/.claude/skills/z`, { recursive: true });
    vol.writeFileSync(`${POSIX_HOME}/.claude/skills/z/SKILL.md`, 'x', 'utf8');
    const r = await uninstallSkill('z', {
      platforms: ['claude-code'],
      dryRun: true,
      workspaceRoot: POSIX_WS,
      homeDir: POSIX_HOME,
      deps,
    });
    expect(r[0]?.dryRun).toBe(true);
    expect(vol.existsSync(`${POSIX_HOME}/.claude/skills/z`)).toBe(true);
  });
});

describe('detectPlatforms branches', () => {
  it('detects vscode via which code', async () => {
    const vol = new Volume();
    const deps = createMemfsDeps(vol, { which: { code: '/bin/code' } });
    const rows = await detectPlatforms({ workspaceRoot: POSIX_WS, homeDir: POSIX_HOME, deps });
    expect(rows.find((r) => r.platform === 'vscode')?.detected).toBe(true);
  });

  it('detects cursor via .cursor in home', async () => {
    const vol = new Volume();
    vol.mkdirSync(`${POSIX_HOME}/.cursor`, { recursive: true });
    const deps = createMemfsDeps(vol);
    const rows = await detectPlatforms({ workspaceRoot: POSIX_WS, homeDir: POSIX_HOME, deps });
    expect(rows.find((r) => r.platform === 'cursor')?.detected).toBe(true);
  });

  it('detects windsurf via rules file', async () => {
    const vol = new Volume();
    vol.mkdirSync(POSIX_WS, { recursive: true });
    vol.writeFileSync(`${POSIX_WS}/.windsurfrules`, '#', 'utf8');
    const deps = createMemfsDeps(vol);
    const rows = await detectPlatforms({ workspaceRoot: POSIX_WS, homeDir: POSIX_HOME, deps });
    expect(rows.find((r) => r.platform === 'windsurf')?.detected).toBe(true);
  });
});

describe('SkillInstaller helpers', () => {
  it('getAdapter and listAdapters', () => {
    const s = new SkillInstaller();
    expect(s.listAdapters()).toContain('cursor');
    expect(s.getAdapter('cursor').id).toBe('cursor');
  });
});

describe('VsCodeAdapter dry-run and list merge', () => {
  it('dry-run install', async () => {
    const vol = new Volume();
    const deps = createMemfsDeps(vol);
    seedPackage(vol, skillMdFrontmatter('dr'));
    const a = new VsCodeAdapter();
    const r = await a.install(minimalManifest('dr'), paths(), { packageRoot: PKG, dryRun: true, deps }, deps);
    expect(r.dryRun).toBe(true);
  });

  it('lists workspace and global skills', async () => {
    const vol = new Volume();
    const deps = createMemfsDeps(vol);
    vol.mkdirSync(`${POSIX_WS}/.vscode/skills/ws`, { recursive: true });
    vol.writeFileSync(`${POSIX_WS}/.vscode/skills/ws/SKILL.md`, 'a', 'utf8');
    vol.mkdirSync(`${POSIX_HOME}/.vscode/extensions/skill-orchestrator/skills/gl`, { recursive: true });
    vol.writeFileSync(`${POSIX_HOME}/.vscode/extensions/skill-orchestrator/skills/gl/SKILL.md`, 'b', 'utf8');
    const a = new VsCodeAdapter();
    const rows = await a.list(paths(), deps);
    expect(rows.some((x) => x.name === 'ws')).toBe(true);
    expect(rows.some((x) => x.name === 'gl')).toBe(true);
  });
});

describe('WindsurfAdapter uninstall and list', () => {
  it('uninstall removes markers', async () => {
    const vol = new Volume();
    const deps = createMemfsDeps(vol);
    vol.mkdirSync(POSIX_WS, { recursive: true });
    vol.writeFileSync(
      `${POSIX_WS}/.windsurfrules`,
      '<!-- SKILL: wx START -->\nx\n<!-- SKILL: wx END -->',
      'utf8',
    );
    const a = new WindsurfAdapter();
    await a.uninstall('wx', paths(), {}, deps);
    const t = vol.readFileSync(`${POSIX_WS}/.windsurfrules`, 'utf8') as string;
    expect(t.includes('wx')).toBe(false);
  });

  it('list skills', async () => {
    const vol = new Volume();
    const deps = createMemfsDeps(vol);
    vol.mkdirSync(POSIX_WS, { recursive: true });
    vol.writeFileSync(`${POSIX_WS}/.windsurfrules`, '<!-- SKILL: z START -->\n<!-- SKILL: z END -->', 'utf8');
    const a = new WindsurfAdapter();
    const rows = await a.list(paths(), deps);
    expect(rows.map((r) => r.name)).toContain('z');
  });
});
