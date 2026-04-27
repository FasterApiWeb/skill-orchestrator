import type { SkillManifest } from '../../models/skill-manifest';
import type {
  InstallOptions,
  InstallResult,
  InstalledSkillEntry,
  ResolvedInstallPaths,
  SkillPlatformAdapter,
} from '../installer-types';
import type { InstallerDeps } from '../installer-deps';
import { copyDir, pathExists, readUtf8, rmRf, safeSkillDirName } from '../installer-fs-utils';
import { validateSkillPackage } from '../validator';

/**
 * VS Code: workspace `.vscode/skills/{name}/` or global `~/.vscode/extensions/skill-orchestrator/skills/{name}/`.
 */
export class VsCodeAdapter implements SkillPlatformAdapter {
  readonly id = 'vscode' as const;

  private destDir(
    paths: ResolvedInstallPaths,
    deps: InstallerDeps,
    name: string,
    vscodeTarget: 'workspace' | 'global' | undefined,
  ): string {
    const safe = safeSkillDirName(name);
    if (vscodeTarget === 'global') {
      return deps.path.join(
        paths.homeDir,
        '.vscode',
        'extensions',
        'skill-orchestrator',
        'skills',
        safe,
      );
    }
    return deps.path.join(paths.workspaceRoot, '.vscode', 'skills', safe);
  }

  /**
   * Copies SKILL.md, optional references, and skill.json into the VS Code skills tree.
   */
  async install(
    manifest: SkillManifest,
    paths: ResolvedInstallPaths,
    options: InstallOptions,
    deps: InstallerDeps,
  ): Promise<InstallResult> {
    const dest = this.destDir(paths, deps, manifest.name, options.vscodeTarget);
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
      await deps.fs.promises.writeFile(
        deps.path.join(dest, 'skill.json'),
        JSON.stringify(manifest, null, 2),
        'utf8',
      );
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

      return {
        platform: this.id,
        success: true,
        pathsWritten: planned,
        message: `Installed to ${dest}`,
      };
    } catch (e) {
      for (const r of rollback.reverse()) await r().catch(() => {});
      return {
        platform: this.id,
        success: false,
        error: e instanceof Error ? e.message : String(e),
        backupPath,
      };
    }
  }

  /**
   * Removes the skill folder from workspace or global VS Code skills root.
   */
  async uninstall(
    skillName: string,
    paths: ResolvedInstallPaths,
    options: Pick<InstallOptions, 'vscodeTarget' | 'dryRun' | 'deps'>,
    deps: InstallerDeps,
  ): Promise<InstallResult> {
    const dest = this.destDir(paths, deps, skillName, options.vscodeTarget);
    if (options.dryRun) {
      return { platform: this.id, success: true, dryRun: true, message: `Would remove ${dest}` };
    }
    try {
      if (!(await pathExists(deps, dest)))
        return { platform: this.id, success: true, message: 'Skill not installed' };
      await rmRf(deps, dest);
      return { platform: this.id, success: true, message: `Removed ${dest}` };
    } catch (err) {
      return {
        platform: this.id,
        success: false,
        error: err instanceof Error ? err.message : String(err),
      };
    }
  }

  /**
   * Merges workspace and global skill folders (deduped by name).
   */
  async list(paths: ResolvedInstallPaths, deps: InstallerDeps): Promise<InstalledSkillEntry[]> {
    const seen = new Set<string>();
    const out: InstalledSkillEntry[] = [];

    const scanRoot = async (root: string): Promise<void> => {
      if (!(await pathExists(deps, root))) return;
      for (const n of await deps.fs.promises.readdir(root)) {
        const dir = deps.path.join(root, n);
        const st = await deps.fs.promises.stat(dir).catch(() => null);
        if (!st?.isDirectory()) continue;
        if (!(await pathExists(deps, deps.path.join(dir, 'SKILL.md')))) continue;
        if (seen.has(n)) continue;
        seen.add(n);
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
    };

    await scanRoot(deps.path.join(paths.workspaceRoot, '.vscode', 'skills'));
    await scanRoot(
      deps.path.join(paths.homeDir, '.vscode', 'extensions', 'skill-orchestrator', 'skills'),
    );
    return out;
  }
}
