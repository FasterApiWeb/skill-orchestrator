import type { SkillManifest } from '../../models/skill-manifest';
import type { InstallOptions, InstallResult, InstalledSkillEntry, ResolvedInstallPaths, SkillPlatformAdapter } from '../installer-types';
import type { InstallerDeps } from '../installer-deps';
import { pathExists, readUtf8, safeSkillDirName } from '../installer-fs-utils';

function begin(normName: string): string {
  return `# SKILL-ORCHESTRATOR REPLIT BEGIN ${normName}`;
}

function end(normName: string): string {
  return `# SKILL-ORCHESTRATOR REPLIT END ${normName}`;
}

function block(skillName: string, body: string): string {
  const n = safeSkillDirName(skillName);
  return `\n${begin(n)}\n${body.trim()}\n${end(n)}\n`;
}

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function strip(content: string, skillName: string): string {
  const n = safeSkillDirName(skillName);
  const re = new RegExp(`\\n?${escapeRegExp(begin(n))}[\\s\\S]*?${escapeRegExp(end(n))}\\n?`, 'g');
  return content.replace(re, '\n').replace(/\n{3,}/g, '\n\n');
}

/**
 * Replit: appends a marked block into `.replit` (treated as text config).
 */
export class ReplitAdapter implements SkillPlatformAdapter {
  readonly id = 'replit' as const;

  private file(paths: ResolvedInstallPaths, deps: InstallerDeps): string {
    return deps.path.join(paths.workspaceRoot, '.replit');
  }

  /**
   * Injects SKILL.md between orchestrator markers in `.replit`.
   */
  async install(manifest: SkillManifest, paths: ResolvedInstallPaths, options: InstallOptions, deps: InstallerDeps): Promise<InstallResult> {
    const target = this.file(paths, deps);
    const md = await readUtf8(deps, deps.path.join(paths.packageRoot, 'SKILL.md'));
    const b = block(manifest.name, md);
    const existed = await pathExists(deps, target);
    let prev = '';
    if (existed) prev = await readUtf8(deps, target);

    if (options.dryRun) {
      return { platform: this.id, success: true, dryRun: true, message: `Would update ${target}`, pathsWritten: [target] };
    }

    try {
      const norm = safeSkillDirName(manifest.name);
      let next = prev.includes(begin(norm)) ? strip(prev, manifest.name) : prev;
      if (next && !next.endsWith('\n')) next += '\n';
      next += b;
      await deps.fs.promises.writeFile(target, next, 'utf8');
      return { platform: this.id, success: true, pathsWritten: [target], message: `Updated ${target}` };
    } catch (e) {
      try {
        if (existed) await deps.fs.promises.writeFile(target, prev, 'utf8');
        else await deps.fs.promises.rm(target, { force: true });
      } catch {
        /* ignore */
      }
      return { platform: this.id, success: false, error: e instanceof Error ? e.message : String(e) };
    }
  }

  /**
   * Removes the orchestrator block from `.replit`.
   */
  async uninstall(
    skillName: string,
    paths: ResolvedInstallPaths,
    options: Pick<InstallOptions, 'vscodeTarget' | 'dryRun' | 'deps'>,
    deps: InstallerDeps,
  ): Promise<InstallResult> {
    const target = this.file(paths, deps);
    if (options.dryRun) {
      return { platform: this.id, success: true, dryRun: true, message: `Would strip ${skillName}` };
    }
    if (!(await pathExists(deps, target))) return { platform: this.id, success: true, message: 'No .replit' };
    const cur = await readUtf8(deps, target);
    await deps.fs.promises.writeFile(target, strip(cur, skillName), 'utf8');
    return { platform: this.id, success: true, message: `Removed ${skillName}` };
  }

  /**
   * Lists skills by scanning BEGIN markers in `.replit`.
   */
  async list(paths: ResolvedInstallPaths, deps: InstallerDeps): Promise<InstalledSkillEntry[]> {
    const target = this.file(paths, deps);
    if (!(await pathExists(deps, target))) return [];
    const text = await readUtf8(deps, target);
    const re = /# SKILL-ORCHESTRATOR REPLIT BEGIN ([^\n]+)/g;
    const out: InstalledSkillEntry[] = [];
    let m: RegExpExecArray | null;
    while ((m = re.exec(text)) !== null) {
      out.push({ name: m[1].trim(), platform: this.id, path: target });
    }
    return out;
  }
}
