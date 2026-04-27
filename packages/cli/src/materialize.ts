import { execFile } from 'child_process';
import fs from 'fs/promises';
import os from 'os';
import path from 'path';
import { promisify } from 'util';

import type { RankedSkillResult } from '@skill-orchestrator/core';

const execFileAsync = promisify(execFile);

export function npmPackageNameFromInstallCmd(installCmd: string, fallback: string): string {
  const m = installCmd.match(/npm(?:\s+install|\s+i)\s+(@?[\w.-]+\/[\w.-]+|[\w.-]+)/i);
  if (m) return m[1];
  return fallback;
}

function isGitHubUrl(u: string): boolean {
  return /github\.com[/:][^/]+\/[^/\s]+/i.test(u);
}

function safeSkillName(raw: string): string {
  let s = raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/^-+|-+$/g, '');
  if (!s) s = 'skill';
  if (s.length > 214) s = s.slice(0, 214);
  if (s.startsWith('-')) s = `x${s}`;
  return s;
}

async function findSkillJsonRoot(dir: string): Promise<string> {
  try {
    await fs.access(path.join(dir, 'skill.json'));
    return dir;
  } catch {
    const ents = await fs.readdir(dir, { withFileTypes: true });
    for (const e of ents) {
      if (e.isDirectory()) {
        try {
          return await findSkillJsonRoot(path.join(dir, e.name));
        } catch {
          /* try next */
        }
      }
    }
  }
  throw new Error(`No skill.json under ${dir}`);
}

/**
 * Resolves a local directory or `.zip` to a package root containing `skill.json`.
 */
export async function resolveLocalPackagePath(arg: string): Promise<{
  packageRoot: string;
  cleanup: () => Promise<void>;
}> {
  const resolved = path.resolve(arg);
  const st = await fs.stat(resolved);
  if (st.isDirectory()) {
    const root = await findSkillJsonRoot(resolved);
    return { packageRoot: root, cleanup: async () => {} };
  }
  if (resolved.toLowerCase().endsWith('.zip')) {
    const tmp = await fs.mkdtemp(path.join(os.tmpdir(), 'so-local-zip-'));
    const cleanup = async (): Promise<void> => {
      await fs.rm(tmp, { recursive: true, force: true });
    };
    try {
      await execFileAsync('unzip', ['-q', '-o', resolved, '-d', tmp], {
        maxBuffer: 50 * 1024 * 1024,
      });
    } catch (e) {
      await cleanup();
      throw new Error(
        e instanceof Error
          ? `Failed to unzip (is unzip installed?): ${e.message}`
          : 'Failed to unzip package',
      );
    }
    const root = await findSkillJsonRoot(tmp);
    return { packageRoot: root, cleanup };
  }
  throw new Error(`Path must be a directory or .zip file: ${arg}`);
}

/**
 * Downloads or synthesizes a skill package from discovery metadata into a temp directory.
 */
export async function materializeSkillPackage(meta: RankedSkillResult): Promise<{
  packageRoot: string;
  cleanup: () => Promise<void>;
}> {
  const tmp = await fs.mkdtemp(path.join(os.tmpdir(), 'so-pkg-'));
  const cleanup = async (): Promise<void> => {
    await fs.rm(tmp, { recursive: true, force: true });
  };

  const tryNpm = async (): Promise<string | null> => {
    const pkg = npmPackageNameFromInstallCmd(meta.installCmd, meta.name);
    try {
      const dest = path.join(tmp, 'npm-pack');
      await fs.mkdir(dest, { recursive: true });
      await execFileAsync('npm', ['pack', pkg, '--pack-destination', dest], {
        maxBuffer: 20 * 1024 * 1024,
      });
      const files = await fs.readdir(dest);
      const tgz = files.find((f) => f.endsWith('.tgz'));
      if (!tgz) return null;
      const extractDir = path.join(tmp, 'extracted');
      await fs.mkdir(extractDir, { recursive: true });
      await execFileAsync('tar', ['-xzf', path.join(dest, tgz), '-C', extractDir], {
        maxBuffer: 20 * 1024 * 1024,
      });
      return await findSkillJsonRoot(extractDir);
    } catch {
      return null;
    }
  };

  const tryGit = async (): Promise<string | null> => {
    if (!isGitHubUrl(meta.url)) return null;
    let cloneUrl = meta.url.replace(/\/$/, '');
    if (!cloneUrl.endsWith('.git')) {
      cloneUrl = `${cloneUrl}.git`;
    }
    try {
      const repoDir = path.join(tmp, 'repo');
      await execFileAsync('git', ['clone', '--depth', '1', cloneUrl, repoDir], {
        maxBuffer: 20 * 1024 * 1024,
      });
      return await findSkillJsonRoot(repoDir);
    } catch {
      return null;
    }
  };

  let root: string | null = null;
  if (meta.source === 'npm' || /npm\s+i/i.test(meta.installCmd)) {
    root = await tryNpm();
  }
  if (!root && meta.source === 'github') {
    root = await tryGit();
  }
  if (!root) {
    const syn = path.join(tmp, 'synthetic');
    await fs.mkdir(syn, { recursive: true });
    const name = safeSkillName(meta.name);
    const manifest = {
      name,
      version: '1.0.0',
      description: meta.description.slice(0, 2000),
      author: { name: (meta.author || 'unknown').slice(0, 100) },
      license: meta.license || 'Apache-2.0',
      category: 'utility',
      tags: meta.compatibility ?? [],
    };
    await fs.writeFile(
      path.join(syn, 'SKILL.md'),
      `# ${meta.name}\n\n${meta.description}\n\nSource: ${meta.url}\n`,
      'utf8',
    );
    await fs.writeFile(path.join(syn, 'skill.json'), JSON.stringify(manifest, null, 2), 'utf8');
    root = syn;
  }

  return { packageRoot: root, cleanup };
}
