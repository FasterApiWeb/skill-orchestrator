import { execFile } from 'child_process';
import path from 'path';
import { promisify } from 'util';

import { test, expect } from '@playwright/test';

const execFileAsync = promisify(execFile);

const repoRoot = path.resolve(__dirname, '..', '..');
const cliEntry = path.join(repoRoot, 'packages', 'cli', 'dist', 'index.js');

test.describe('CLI smoke', () => {
  test('prints help topics', async () => {
    const { stdout } = await execFileAsync(process.execPath, [cliEntry, 'help', 'topics'], {
      cwd: repoRoot,
    });
    expect(stdout).toContain('Available help topics');
  });

  test('reports version flag via commander', async () => {
    const { stdout } = await execFileAsync(process.execPath, [cliEntry, '--version'], {
      cwd: repoRoot,
    });
    expect(stdout.trim().length).toBeGreaterThan(0);
  });
});
