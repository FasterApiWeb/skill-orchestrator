import { execFile } from 'child_process';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { promisify } from 'util';

const execFileAsync = promisify(execFile);

/**
 * Injectable IO surface for installers (real `fs`, `memfs`, mocked `which`, etc.).
 */
export interface InstallerDeps {
  fs: Pick<typeof fs, 'promises'>;
  path: typeof path;
  homedir: () => string;
  cwd: () => string;
  env: NodeJS.ProcessEnv;
  /** Resolve an executable name to an absolute path, or `null`. */
  which: (cmd: string) => Promise<string | null>;
  /** Used by Codex adapter to emit instructions. */
  stdout: { write: (chunk: string) => void };
}

/**
 * Default `which` using POSIX `which` or Windows `where`.
 */
export async function defaultWhich(cmd: string): Promise<string | null> {
  const isWin = process.platform === 'win32';
  try {
    const { stdout } = await execFileAsync(isWin ? 'where' : 'which', [cmd], { encoding: 'utf8' });
    const line = stdout.trim().split(/[\r\n]/)[0]?.trim();
    return line || null;
  } catch {
    return null;
  }
}

/**
 * Production dependencies (Node `fs.promises`, real home dir, `process.env`).
 */
export function defaultInstallerDeps(): InstallerDeps {
  return {
    fs,
    path,
    homedir: () => os.homedir(),
    cwd: () => process.cwd(),
    env: process.env,
    which: defaultWhich,
    stdout: process.stdout,
  };
}
