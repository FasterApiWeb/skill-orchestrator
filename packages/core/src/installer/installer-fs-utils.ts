import type { InstallerDeps } from './installer-deps';

/**
 * Returns true if `path` is reachable.
 */
export async function pathExists(deps: InstallerDeps, p: string): Promise<boolean> {
  try {
    await deps.fs.promises.access(p);
    return true;
  } catch {
    return false;
  }
}

/**
 * Reads UTF-8 text or throws.
 */
export async function readUtf8(deps: InstallerDeps, p: string): Promise<string> {
  return deps.fs.promises.readFile(p, 'utf8');
}

/**
 * Recursively copies a directory tree (files + subdirs).
 */
export async function copyDir(deps: InstallerDeps, src: string, dest: string): Promise<void> {
  await deps.fs.promises.mkdir(dest, { recursive: true });
  const entries = await deps.fs.promises.readdir(src, { withFileTypes: true });
  for (const e of entries) {
    const s = deps.path.join(src, e.name);
    const d = deps.path.join(dest, e.name);
    if (e.isDirectory()) {
      await copyDir(deps, s, d);
    } else if (e.isFile()) {
      await deps.fs.promises.copyFile(s, d);
    }
  }
}

/**
 * Removes a path if it exists (file or directory).
 */
export async function rmRf(deps: InstallerDeps, p: string): Promise<void> {
  try {
    await deps.fs.promises.rm(p, { recursive: true, force: true });
  } catch {
    /* ignore */
  }
}

/**
 * Safe directory name derived from manifest `name`.
 */
export function safeSkillDirName(skillName: string): string {
  return skillName
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9._-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 200) || 'skill';
}
