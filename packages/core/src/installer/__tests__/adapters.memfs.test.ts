import { Volume } from 'memfs';

import { ClaudeAiAdapter } from '../adapters/claude-ai-adapter';
import { ClaudeCodeAdapter } from '../adapters/claude-code-adapter';
import { CodexAdapter } from '../adapters/codex-adapter';
import { CursorAdapter } from '../adapters/cursor-adapter';
import { ReplitAdapter } from '../adapters/replit-adapter';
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

describe('ClaudeCodeAdapter (memfs)', () => {
  const adapter = new ClaudeCodeAdapter();

  it('installs SKILL.md, references, and skill.json', async () => {
    const vol = new Volume();
    const deps = createMemfsDeps(vol);
    const md = skillMdFrontmatter('my-skill');
    seedPackage(vol, md, { 'references/note.md': 'hello', 'skill.json': '{}' });
    vol.writeFileSync(`${PKG}/skill.json`, JSON.stringify(minimalManifest('my-skill')), 'utf8');
    const manifest = minimalManifest('my-skill');
    const r = await adapter.install(manifest, paths(), { packageRoot: PKG, deps }, deps);
    expect(r.success).toBe(true);
    const dest = `${POSIX_HOME}/.claude/skills/my-skill/SKILL.md`;
    expect(vol.existsSync(dest)).toBe(true);
    expect(vol.readFileSync(`${POSIX_HOME}/.claude/skills/my-skill/references/note.md`, 'utf8')).toBe('hello');
  });

  it('dry-run does not write', async () => {
    const vol = new Volume();
    const deps = createMemfsDeps(vol);
    seedPackage(vol, skillMdFrontmatter('a'));
    const r = await adapter.install(minimalManifest('a'), paths(), { packageRoot: PKG, dryRun: true, deps }, deps);
    expect(r.dryRun).toBe(true);
    expect(vol.existsSync(`${POSIX_HOME}/.claude/skills`)).toBe(false);
  });

  it('backs up and rolls back when copied package fails size validation', async () => {
    const vol = new Volume();
    const deps = createMemfsDeps(vol);
    seedPackage(vol, skillMdFrontmatter('my-skill'));
    vol.mkdirSync(`${PKG}/references`, { recursive: true });
    vol.writeFileSync(`${PKG}/references/huge.dat`, Buffer.alloc(6 * 1024 * 1024));
    vol.mkdirSync(`${POSIX_HOME}/.claude/skills/my-skill`, { recursive: true });
    vol.writeFileSync(`${POSIX_HOME}/.claude/skills/my-skill/SKILL.md`, 'old', 'utf8');
    const r = await adapter.install(minimalManifest('my-skill'), paths(), { packageRoot: PKG, deps }, deps);
    expect(r.success).toBe(false);
    expect(vol.readFileSync(`${POSIX_HOME}/.claude/skills/my-skill/SKILL.md`, 'utf8')).toBe('old');
  });

  it('uninstall removes folder', async () => {
    const vol = new Volume();
    const deps = createMemfsDeps(vol);
    vol.mkdirSync(`${POSIX_HOME}/.claude/skills/x`, { recursive: true });
    vol.writeFileSync(`${POSIX_HOME}/.claude/skills/x/SKILL.md`, 'x', 'utf8');
    const r = await adapter.uninstall('x', paths(), {}, deps);
    expect(r.success).toBe(true);
    expect(vol.existsSync(`${POSIX_HOME}/.claude/skills/x`)).toBe(false);
  });

  it('lists installed skills', async () => {
    const vol = new Volume();
    const deps = createMemfsDeps(vol);
    vol.mkdirSync(`${POSIX_HOME}/.claude/skills/z`, { recursive: true });
    vol.writeFileSync(`${POSIX_HOME}/.claude/skills/z/SKILL.md`, 'x', 'utf8');
    vol.writeFileSync(`${POSIX_HOME}/.claude/skills/z/skill.json`, JSON.stringify({ version: '2.0.0' }), 'utf8');
    const list = await adapter.list(paths(), deps);
    expect(list.some((l) => l.name === 'z' && l.version === '2.0.0')).toBe(true);
  });
});

describe('VsCodeAdapter (memfs)', () => {
  const adapter = new VsCodeAdapter();

  it('installs to workspace .vscode/skills', async () => {
    const vol = new Volume();
    const deps = createMemfsDeps(vol);
    seedPackage(vol, skillMdFrontmatter('vs'));
    const manifest = minimalManifest('vs');
    const r = await adapter.install(manifest, paths(), { packageRoot: PKG, deps }, deps);
    expect(r.success).toBe(true);
    expect(vol.existsSync(`${POSIX_WS}/.vscode/skills/vs/SKILL.md`)).toBe(true);
  });

  it('installs global when vscodeTarget global', async () => {
    const vol = new Volume();
    const deps = createMemfsDeps(vol);
    seedPackage(vol, skillMdFrontmatter('g'));
    const r = await adapter.install(minimalManifest('g'), paths(), { packageRoot: PKG, vscodeTarget: 'global', deps }, deps);
    expect(r.success).toBe(true);
    expect(vol.existsSync(`${POSIX_HOME}/.vscode/extensions/skill-orchestrator/skills/g/SKILL.md`)).toBe(true);
  });

  it('uninstall workspace install', async () => {
    const vol = new Volume();
    const deps = createMemfsDeps(vol);
    vol.mkdirSync(`${POSIX_WS}/.vscode/skills/u`, { recursive: true });
    vol.writeFileSync(`${POSIX_WS}/.vscode/skills/u/SKILL.md`, 'x', 'utf8');
    const r = await adapter.uninstall('u', paths(), { vscodeTarget: 'workspace' }, deps);
    expect(r.success).toBe(true);
  });
});

describe('CursorAdapter (memfs)', () => {
  const adapter = new CursorAdapter();

  it('creates .cursorrules with delimiters', async () => {
    const vol = new Volume();
    const deps = createMemfsDeps(vol);
    seedPackage(vol, skillMdFrontmatter('cur'));
    const r = await adapter.install(minimalManifest('cur'), paths(), { packageRoot: PKG, deps }, deps);
    expect(r.success).toBe(true);
    const text = vol.readFileSync(`${POSIX_WS}/.cursorrules`, 'utf8') as string;
    expect(text).toContain('<!-- SKILL: cur START -->');
    expect(text).toContain('<!-- SKILL: cur END -->');
  });

  it('uninstall strips block', async () => {
    const vol = new Volume();
    const deps = createMemfsDeps(vol);
    vol.mkdirSync(POSIX_WS, { recursive: true });
    vol.writeFileSync(
      `${POSIX_WS}/.cursorrules`,
      `base\n<!-- SKILL: cur START -->\nold\n<!-- SKILL: cur END -->\n`,
      'utf8',
    );
    await adapter.uninstall('cur', paths(), {}, deps);
    const text = vol.readFileSync(`${POSIX_WS}/.cursorrules`, 'utf8') as string;
    expect(text.includes('SKILL: cur')).toBe(false);
  });

  it('list parses markers', async () => {
    const vol = new Volume();
    const deps = createMemfsDeps(vol);
    vol.mkdirSync(POSIX_WS, { recursive: true });
    vol.writeFileSync(`${POSIX_WS}/.cursorrules`, '<!-- SKILL: a START -->\n<!-- SKILL: a END -->', 'utf8');
    const list = await adapter.list(paths(), deps);
    expect(list.map((x) => x.name)).toContain('a');
  });
});

describe('WindsurfAdapter (memfs)', () => {
  const adapter = new WindsurfAdapter();

  it('writes .windsurfrules delimiters', async () => {
    const vol = new Volume();
    const deps = createMemfsDeps(vol);
    seedPackage(vol, skillMdFrontmatter('w'));
    const r = await adapter.install(minimalManifest('w'), paths(), { packageRoot: PKG, deps }, deps);
    expect(r.success).toBe(true);
    const t = vol.readFileSync(`${POSIX_WS}/.windsurfrules`, 'utf8') as string;
    expect(t).toContain('<!-- SKILL: w START -->');
  });
});

describe('CodexAdapter (memfs)', () => {
  const adapter = new CodexAdapter();

  it('dry-run returns snippet without bash blocks in message', async () => {
    const vol = new Volume();
    const deps = createMemfsDeps(vol);
    const md = `${skillMdFrontmatter('c')}\n\`\`\`bash\necho hi\n\`\`\`\n`;
    seedPackage(vol, md);
    const r = await adapter.install(minimalManifest('c'), paths(), { packageRoot: PKG, dryRun: true, deps }, deps);
    expect(r.success).toBe(true);
    expect(r.message?.includes('echo hi')).toBe(false);
    expect(r.message?.includes('# Skill: c')).toBe(true);
  });

  it('install writes cache and stdout', async () => {
    const vol = new Volume();
    const deps = createMemfsDeps(vol, { env: { OPENAI_API_KEY: 'x' } });
    seedPackage(vol, skillMdFrontmatter('cod'));
    const r = await adapter.install(minimalManifest('cod'), paths(), { packageRoot: PKG, deps }, deps);
    expect(r.success).toBe(true);
    expect(deps.stdout.write).toHaveBeenCalled();
    expect(vol.existsSync(`${POSIX_HOME}/.skill-orchestrator/gpt/cod/system-prompt.txt`)).toBe(true);
  });
});

describe('ReplitAdapter (memfs)', () => {
  const adapter = new ReplitAdapter();

  it('appends marked block to .replit', async () => {
    const vol = new Volume();
    const deps = createMemfsDeps(vol);
    seedPackage(vol, skillMdFrontmatter('rep'));
    const r = await adapter.install(minimalManifest('rep'), paths(), { packageRoot: PKG, deps }, deps);
    expect(r.success).toBe(true);
    const t = vol.readFileSync(`${POSIX_WS}/.replit`, 'utf8') as string;
    expect(t).toContain('SKILL-ORCHESTRATOR REPLIT BEGIN rep');
  });
});

describe('ClaudeAiAdapter (memfs)', () => {
  const adapter = new ClaudeAiAdapter();

  it('dry-run', async () => {
    const vol = new Volume();
    const deps = createMemfsDeps(vol);
    seedPackage(vol, skillMdFrontmatter('dry'));
    const r = await adapter.install(minimalManifest('dry'), paths(), { packageRoot: PKG, dryRun: true, deps }, deps);
    expect(r.dryRun).toBe(true);
  });

  it('upgrade replaces existing export and removes backup', async () => {
    const vol = new Volume();
    const deps = createMemfsDeps(vol);
    vol.mkdirSync(`${POSIX_HOME}/.skill-orchestrator/export/claude-ai/upg`, { recursive: true });
    vol.writeFileSync(`${POSIX_HOME}/.skill-orchestrator/export/claude-ai/upg/SKILL.md`, 'legacy', 'utf8');
    seedPackage(vol, skillMdFrontmatter('upg'));
    const r = await adapter.install(minimalManifest('upg'), paths(), { packageRoot: PKG, deps }, deps);
    expect(r.success).toBe(true);
    expect((vol.readFileSync(`${POSIX_HOME}/.skill-orchestrator/export/claude-ai/upg/SKILL.md`, 'utf8') as string).includes('name: upg')).toBe(
      true,
    );
  });

  it('exports under ~/.skill-orchestrator/export/claude-ai', async () => {
    const vol = new Volume();
    const deps = createMemfsDeps(vol);
    seedPackage(vol, skillMdFrontmatter('ai'));
    const r = await adapter.install(minimalManifest('ai'), paths(), { packageRoot: PKG, deps }, deps);
    expect(r.success).toBe(true);
    expect(vol.existsSync(`${POSIX_HOME}/.skill-orchestrator/export/claude-ai/ai/SKILL.md`)).toBe(true);
  });

  it('lists and uninstalls export folder', async () => {
    const vol = new Volume();
    const deps = createMemfsDeps(vol);
    vol.mkdirSync(`${POSIX_HOME}/.skill-orchestrator/export/claude-ai/k`, { recursive: true });
    vol.writeFileSync(`${POSIX_HOME}/.skill-orchestrator/export/claude-ai/k/SKILL.md`, 'x', 'utf8');
    const listed = await adapter.list(paths(), deps);
    expect(listed.some((x) => x.name === 'k')).toBe(true);
    await adapter.uninstall('k', paths(), {}, deps);
    expect(vol.existsSync(`${POSIX_HOME}/.skill-orchestrator/export/claude-ai/k`)).toBe(false);
  });
});

describe('ReplitAdapter extra', () => {
  const adapter = new ReplitAdapter();

  it('uninstall dry-run', async () => {
    const vol = new Volume();
    const deps = createMemfsDeps(vol);
    const r = await adapter.uninstall('nope', paths(), { dryRun: true }, deps);
    expect(r.dryRun).toBe(true);
  });

  it('list empty when no file', async () => {
    const vol = new Volume();
    const deps = createMemfsDeps(vol);
    expect(await adapter.list(paths(), deps)).toEqual([]);
  });
});

describe('CodexAdapter uninstall', () => {
  const adapter = new CodexAdapter();

  it('dry-run uninstall', async () => {
    const vol = new Volume();
    const deps = createMemfsDeps(vol);
    const r = await adapter.uninstall('n', paths(), { dryRun: true }, deps);
    expect(r.dryRun).toBe(true);
  });

  it('removes cache dir', async () => {
    const vol = new Volume();
    const deps = createMemfsDeps(vol);
    vol.mkdirSync(`${POSIX_HOME}/.skill-orchestrator/gpt/xx`, { recursive: true });
    vol.writeFileSync(`${POSIX_HOME}/.skill-orchestrator/gpt/xx/system-prompt.txt`, 'a', 'utf8');
    await adapter.uninstall('xx', paths(), {}, deps);
    expect(vol.existsSync(`${POSIX_HOME}/.skill-orchestrator/gpt/xx`)).toBe(false);
  });
});

describe('VsCodeAdapter global uninstall', () => {
  const adapter = new VsCodeAdapter();

  it('removes global skill dir', async () => {
    const vol = new Volume();
    const deps = createMemfsDeps(vol);
    vol.mkdirSync(`${POSIX_HOME}/.vscode/extensions/skill-orchestrator/skills/gg`, { recursive: true });
    vol.writeFileSync(`${POSIX_HOME}/.vscode/extensions/skill-orchestrator/skills/gg/SKILL.md`, 'z', 'utf8');
    await adapter.uninstall('gg', paths(), { vscodeTarget: 'global' }, deps);
    expect(vol.existsSync(`${POSIX_HOME}/.vscode/extensions/skill-orchestrator/skills/gg`)).toBe(false);
  });
});
