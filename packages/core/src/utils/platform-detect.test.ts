import fs from 'fs';
import os from 'os';
import path from 'path';

import { listSyncedPlatformHints } from './platform-detect';

describe('listSyncedPlatformHints', () => {
  it('detects filesystem markers', () => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'so-pd-'));
    fs.mkdirSync(path.join(root, '.vscode'), { recursive: true });
    fs.writeFileSync(path.join(root, '.cursorrules'), '# x', 'utf8');
    const home = fs.mkdtempSync(path.join(os.tmpdir(), 'so-home-'));
    fs.mkdirSync(path.join(home, '.claude'), { recursive: true });
    const found = listSyncedPlatformHints(root, home);
    expect(found).toEqual(expect.arrayContaining(['vscode', 'cursor', 'claude-code']));
  });
});
