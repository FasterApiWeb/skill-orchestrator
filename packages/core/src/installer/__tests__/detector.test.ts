import { Volume } from 'memfs';

import { detectPlatforms } from '../detector';
import { POSIX_HOME, POSIX_WS, createMemfsDeps } from './memfs-setup';

describe('detectPlatforms', () => {
  it('detects claude-code from home .claude', async () => {
    const vol = new Volume();
    vol.mkdirSync(`${POSIX_HOME}/.claude`, { recursive: true });
    const deps = createMemfsDeps(vol, { which: {} });
    const rows = await detectPlatforms({ workspaceRoot: POSIX_WS, homeDir: POSIX_HOME, deps });
    const cc = rows.find((r) => r.platform === 'claude-code');
    expect(cc?.detected).toBe(true);
  });

  it('detects codex when OPENAI_API_KEY and which codex', async () => {
    const vol = new Volume();
    const deps = createMemfsDeps(vol, {
      env: { OPENAI_API_KEY: 'sk-test' },
      which: { codex: '/usr/bin/codex' },
    });
    const rows = await detectPlatforms({ workspaceRoot: POSIX_WS, homeDir: POSIX_HOME, deps });
    const c = rows.find((r) => r.platform === 'codex');
    expect(c?.detected).toBe(true);
    expect(c?.installPath).toContain('codex');
  });

  it('detects replit when REPL_ID set', async () => {
    const vol = new Volume();
    const deps = createMemfsDeps(vol, { env: { REPL_ID: 'abc' } });
    const rows = await detectPlatforms({ workspaceRoot: POSIX_WS, homeDir: POSIX_HOME, deps });
    const r = rows.find((x) => x.platform === 'replit');
    expect(r?.detected).toBe(true);
  });
});
