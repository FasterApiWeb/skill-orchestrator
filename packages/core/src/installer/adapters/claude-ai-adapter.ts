import type { SkillManifest } from '../../models/skill-manifest';
import type { InstallOptions, InstallResult, InstalledSkillEntry, ResolvedInstallPaths, SkillPlatformAdapter } from '../installer-types';
import type { InstallerDeps } from '../installer-deps';
import { copyDir, pathExists, readUtf8, rmRf, safeSkillDirName } from '../installer-fs-utils';
import { validateSkillPackage } from '../validator';

/**
 * Claude.ai export bundle under `~/.skill-orchestrator/export/claude-ai/{name}/`.
 */
export class ClaudeAiAdapter implements SkillPlatformAdapter {
  readonly id = 'claude-ai' as const;

  private dest(paths: ResolvedInstallPaths, deps: InstallerDeps, skillName: string): string {
    return deps.path.join(paths.homeDir, '.skill-orchestrator', 'export', 'claude-ai', safeSkillDirName(skillName));
  }

  /**
   * Copies the skill package into the Claude.ai export folder.
   */
  async install(manifest: SkillManifest, paths: ResolvedInstallPaths, options: InstallOptions, deps: InstallerDeps): Promise<InstallResult> {
    const dest = this.dest(paths, deps, manifest.name);
    const srcSkill = deps.path.join(paths.packageRoot, 'SKILL.md');
    const refs = deps.path.join(paths.packageRoot, 'references');
    const planned = [deps.path.join(dest, 'SKILL.md'), deps.path.join(dest, 'skill.json')];

    if (options.dryRun) {
      return { platform: this.id, success: true, dryRun: true, message: `Would install to ${dest}`, pathsWritten: planned };
    }

    let backupPath: string | undefined;
    const rollback: Array<() => Promise<void>> = [];

    try {
      if (await pathExists(deps, dest)) {
        backupPath = `${dest}.bak.${Date.now()}`;
        await deps.fs.promises.rename(dest, backupPath);
        rollback.push(async () => {
          await rmRf(deps, dest);
          if (backupPath) await deps.fs.promises.rename(backupPath, dest).catch(() => {});
        });
      } else {
        rollback.push(async () => rmRf(deps, dest));
      }

      await deps.fs.promises.mkdir(dest, { recursive: true });
      await deps.fs.promises.copyFile(srcSkill, deps.path.join(dest, 'SKILL.md'));
      await deps.fs.promises.writeFile(deps.path.join(dest, 'skill.json'), JSON.stringify(manifest, null, 2), 'utf8');
      if (await pathExists(deps, refs)) {
        await copyDir(deps, refs, deps.path.join(dest, 'references'));
        planned.push(deps.path.join(dest, 'references'));
      }

      const v = await validateSkillPackage(dest, deps);
      if (!v.valid) throw new Error(v.errors.join('; ') || 'validation failed');

      if (backupPath) {
        await rmRf(deps, backupPath);
        backupPath = undefined;
      }

      return { platform: this.id, success: true, pathsWritten: planned, message: `Exported ${manifest.name}` };
    } catch (e) {
      for (const r of rollback.reverse()) await r().catch(() => {});
      return { platform: this.id, success: false, error: e instanceof Error ? e.message : String(e), backupPath };
    }
  }

  /**
   * Removes the export folder for this skill.
   */
  async uninstall(
    skillName: string,
    paths: ResolvedInstallPaths,
    options: Pick<InstallOptions, 'vscodeTarget' | 'dryRun' | 'deps'>,
    deps: InstallerDeps,
  ): Promise<InstallResult> {
    const dest = this.dest(paths, deps, skillName);
    if (options.dryRun) return { platform: this.id, success: true, dryRun: true, message: `Would remove ${dest}` };
    await rmRf(deps, dest);
    return { platform: this.id, success: true, message: `Removed ${dest}` };
  }

  /**
   * Lists exported Claude.ai skill folders.
   */
  async list(paths: ResolvedInstallPaths, deps: InstallerDeps): Promise<InstalledSkillEntry[]> {
    const root = deps.path.join(paths.homeDir, '.skill-orchestrator', 'export', 'claude-ai');
    if (!(await pathExists(deps, root))) return [];
    const out: InstalledSkillEntry[] = [];
    for (const n of await deps.fs.promises.readdir(root)) {
      const dir = deps.path.join(root, n);
      const st = await deps.fs.promises.stat(dir).catch(() => null);
      if (!st?.isDirectory()) continue;
      if (!(await pathExists(deps, deps.path.join(dir, 'SKILL.md')))) continue;
      let version: string | undefined;
      const sj = deps.path.join(dir, 'skill.json');
      if (await pathExists(deps, sj)) {
        try {
          version = (JSON.parse(await readUtf8(deps, sj)) as { version?: string }).version;
        } catch {
          /* ignore */
        }
      }
      out.push({ name: n, platform: this.id, path: dir, version });
    }
    return out;
  }
}
