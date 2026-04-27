import type { SkillManifest } from '../../models/skill-manifest';
import type { InstallOptions, InstallResult, InstalledSkillEntry, ResolvedInstallPaths, SkillPlatformAdapter } from '../installer-types';
import type { InstallerDeps } from '../installer-deps';
import { copyDir, pathExists, readUtf8, rmRf, safeSkillDirName } from '../installer-fs-utils';
import { validateSkillPackage } from '../validator';

/**
 * Installs skills into `~/.claude/skills/{name}/` (SKILL.md + `references/` + manifest copy).
 */
export class ClaudeCodeAdapter implements SkillPlatformAdapter {
  readonly id = 'claude-code' as const;

  /**
   * Copies the skill package into the Claude Code skills directory, with backup before upgrade.
   */
  async install(manifest: SkillManifest, paths: ResolvedInstallPaths, options: InstallOptions, deps: InstallerDeps): Promise<InstallResult> {
    const name = safeSkillDirName(manifest.name);
    const dest = deps.path.join(paths.homeDir, '.claude', 'skills', name);
    const srcSkill = deps.path.join(paths.packageRoot, 'SKILL.md');
    const refs = deps.path.join(paths.packageRoot, 'references');
    const planned = [deps.path.join(dest, 'SKILL.md'), deps.path.join(dest, 'skill.json')];

    if (options.dryRun) {
      return {
        platform: this.id,
        success: true,
        dryRun: true,
        message: `Would install to ${dest}`,
        pathsWritten: planned,
      };
    }

    let backupPath: string | undefined;
    const rollbackSteps: Array<() => Promise<void>> = [];

    try {
      if (await pathExists(deps, dest)) {
        backupPath = `${dest}.bak.${Date.now()}`;
        await deps.fs.promises.rename(dest, backupPath);
        rollbackSteps.push(async () => {
          await rmRf(deps, dest);
          if (backupPath) await deps.fs.promises.rename(backupPath, dest).catch(() => {});
        });
      } else {
        rollbackSteps.push(async () => rmRf(deps, dest));
      }

      await deps.fs.promises.mkdir(dest, { recursive: true });
      await deps.fs.promises.copyFile(srcSkill, deps.path.join(dest, 'SKILL.md'));
      await deps.fs.promises.writeFile(deps.path.join(dest, 'skill.json'), JSON.stringify(manifest, null, 2), 'utf8');

      if (await pathExists(deps, refs)) {
        await copyDir(deps, refs, deps.path.join(dest, 'references'));
        planned.push(deps.path.join(dest, 'references'));
      }

      const v = await validateSkillPackage(dest, deps);
      if (!v.valid) {
        throw new Error(v.errors.join('; ') || 'validation failed');
      }

      if (backupPath) {
        await rmRf(deps, backupPath);
        backupPath = undefined;
      }

      return {
        platform: this.id,
        success: true,
        pathsWritten: planned,
        message: `Installed ${manifest.name} for Claude Code`,
      };
    } catch (err) {
      for (const step of rollbackSteps.reverse()) {
        await step().catch(() => {});
      }
      return {
        platform: this.id,
        success: false,
        error: err instanceof Error ? err.message : String(err),
        backupPath,
      };
    }
  }

  /**
   * Removes `~/.claude/skills/{name}/`.
   */
  async uninstall(
    skillName: string,
    paths: ResolvedInstallPaths,
    options: Pick<InstallOptions, 'vscodeTarget' | 'dryRun' | 'deps'>,
    deps: InstallerDeps,
  ): Promise<InstallResult> {
    const name = safeSkillDirName(skillName);
    const dest = deps.path.join(paths.homeDir, '.claude', 'skills', name);
    if (options.dryRun) {
      return { platform: this.id, success: true, dryRun: true, message: `Would remove ${dest}` };
    }
    try {
      if (!(await pathExists(deps, dest))) {
        return { platform: this.id, success: true, message: 'Skill not installed' };
      }
      await rmRf(deps, dest);
      return { platform: this.id, success: true, message: `Removed ${dest}` };
    } catch (e) {
      return { platform: this.id, success: false, error: e instanceof Error ? e.message : String(e) };
    }
  }

  /**
   * Lists skill folders under `~/.claude/skills` that contain `SKILL.md`.
   */
  async list(paths: ResolvedInstallPaths, deps: InstallerDeps): Promise<InstalledSkillEntry[]> {
    const root = deps.path.join(paths.homeDir, '.claude', 'skills');
    if (!(await pathExists(deps, root))) return [];
    const names = await deps.fs.promises.readdir(root);
    const out: InstalledSkillEntry[] = [];
    for (const n of names) {
      const dir = deps.path.join(root, n);
      const st = await deps.fs.promises.stat(dir).catch(() => null);
      if (!st?.isDirectory()) continue;
      const md = deps.path.join(dir, 'SKILL.md');
      if (!(await pathExists(deps, md))) continue;
      let version: string | undefined;
      const sj = deps.path.join(dir, 'skill.json');
      if (await pathExists(deps, sj)) {
        try {
          const raw = JSON.parse(await readUtf8(deps, sj)) as { version?: string };
          version = raw.version;
        } catch {
          /* ignore */
        }
      }
      out.push({ name: n, platform: this.id, path: dir, version });
    }
    return out;
  }
}
