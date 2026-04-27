import type { SkillManifest } from '../../models/skill-manifest';
import type { InstallOptions, InstallResult, InstalledSkillEntry, ResolvedInstallPaths, SkillPlatformAdapter } from '../installer-types';
import type { InstallerDeps } from '../installer-deps';
import { pathExists, readUtf8, safeSkillDirName } from '../installer-fs-utils';

function beginMarker(name: string): string {
  return `<!-- SKILL: ${name} START -->`;
}

function endMarker(name: string): string {
  return `<!-- SKILL: ${name} END -->`;
}

function blockFor(name: string, body: string): string {
  return `\n${beginMarker(name)}\n${body.trim()}\n${endMarker(name)}\n`;
}

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function stripBlocks(content: string, skillName: string): string {
  const safe = safeSkillDirName(skillName);
  const re = new RegExp(`\\n?${escapeRegExp(beginMarker(safe))}[\\s\\S]*?${escapeRegExp(endMarker(safe))}\\n?`, 'g');
  return content.replace(re, '\n').replace(/\n{3,}/g, '\n\n');
}

/**
 * Cursor: fenced blocks inside workspace `.cursorrules`.
 */
export class CursorAdapter implements SkillPlatformAdapter {
  readonly id = 'cursor' as const;

  private rulesPath(paths: ResolvedInstallPaths, deps: InstallerDeps): string {
    return deps.path.join(paths.workspaceRoot, '.cursorrules');
  }

  /**
   * Appends or replaces a fenced SKILL block in `.cursorrules`.
   */
  async install(manifest: SkillManifest, paths: ResolvedInstallPaths, options: InstallOptions, deps: InstallerDeps): Promise<InstallResult> {
    const file = this.rulesPath(paths, deps);
    const name = safeSkillDirName(manifest.name);
    const md = await readUtf8(deps, deps.path.join(paths.packageRoot, 'SKILL.md'));
    const block = blockFor(name, md);
    const prevExists = await pathExists(deps, file);
    let previous = '';
    if (prevExists) previous = await readUtf8(deps, file);

    if (options.dryRun) {
      return {
        platform: this.id,
        success: true,
        dryRun: true,
        message: `Would append SKILL block for ${name} to ${file}`,
        pathsWritten: [file],
      };
    }

    try {
      let next = previous.includes(beginMarker(name)) ? stripBlocks(previous, name) : previous;
      if (next && !next.endsWith('\n')) next += '\n';
      next += block;
      await deps.fs.promises.writeFile(file, next, 'utf8');
      return { platform: this.id, success: true, pathsWritten: [file], message: `Updated ${file}` };
    } catch (e) {
      try {
        if (prevExists) await deps.fs.promises.writeFile(file, previous, 'utf8');
        else await deps.fs.promises.rm(file, { force: true });
      } catch {
        /* ignore rollback */
      }
      return { platform: this.id, success: false, error: e instanceof Error ? e.message : String(e) };
    }
  }

  /**
   * Removes the fenced block for this skill from `.cursorrules`.
   */
  async uninstall(
    skillName: string,
    paths: ResolvedInstallPaths,
    options: Pick<InstallOptions, 'vscodeTarget' | 'dryRun' | 'deps'>,
    deps: InstallerDeps,
  ): Promise<InstallResult> {
    const file = this.rulesPath(paths, deps);
    if (options.dryRun) {
      return { platform: this.id, success: true, dryRun: true, message: `Would strip ${skillName} from ${file}` };
    }
    try {
      if (!(await pathExists(deps, file))) return { platform: this.id, success: true, message: 'No .cursorrules' };
      const cur = await readUtf8(deps, file);
      const next = stripBlocks(cur, skillName);
      await deps.fs.promises.writeFile(file, next, 'utf8');
      return { platform: this.id, success: true, message: `Removed ${skillName} from ${file}` };
    } catch (e) {
      return { platform: this.id, success: false, error: e instanceof Error ? e.message : String(e) };
    }
  }

  /**
   * Parses delimiter pairs from `.cursorrules`.
   */
  async list(paths: ResolvedInstallPaths, deps: InstallerDeps): Promise<InstalledSkillEntry[]> {
    const file = this.rulesPath(paths, deps);
    if (!(await pathExists(deps, file))) return [];
    const text = await readUtf8(deps, file);
    const re = /<!-- SKILL: ([^>]+) START -->/g;
    const out: InstalledSkillEntry[] = [];
    let m: RegExpExecArray | null;
    while ((m = re.exec(text)) !== null) {
      const name = m[1].trim();
      out.push({ name, platform: this.id, path: file });
    }
    return out;
  }
}
