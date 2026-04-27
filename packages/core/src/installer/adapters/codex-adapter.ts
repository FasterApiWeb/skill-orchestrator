import type { SkillManifest } from '../../models/skill-manifest';
import type { InstallOptions, InstallResult, InstalledSkillEntry, ResolvedInstallPaths, SkillPlatformAdapter } from '../installer-types';
import type { InstallerDeps } from '../installer-deps';
import { formatCodexSystemPromptSnippet, stripBashSections } from '../adapter-markdown';
import { pathExists, readUtf8, rmRf, safeSkillDirName } from '../installer-fs-utils';

/**
 * OpenAI Codex: cannot reliably auto-install; emits a system-prompt snippet (stdout) and optional cache file.
 */
export class CodexAdapter implements SkillPlatformAdapter {
  readonly id = 'codex' as const;

  private cacheDir(paths: ResolvedInstallPaths, deps: InstallerDeps, name: string): string {
    return deps.path.join(paths.homeDir, '.skill-orchestrator', 'gpt', safeSkillDirName(name));
  }

  /**
   * Prints a stripped SKILL.md as a Codex-oriented system prompt; optionally writes cache when not dry-run.
   */
  async install(manifest: SkillManifest, paths: ResolvedInstallPaths, options: InstallOptions, deps: InstallerDeps): Promise<InstallResult> {
    const raw = await readUtf8(deps, deps.path.join(paths.packageRoot, 'SKILL.md'));
    const stripped = stripBashSections(raw);
    const snippet = formatCodexSystemPromptSnippet(stripped, manifest);

    if (options.dryRun) {
      return {
        platform: this.id,
        success: true,
        dryRun: true,
        message: snippet,
        pathsWritten: [],
      };
    }

    const dir = this.cacheDir(paths, deps, manifest.name);
    let rollbackRm = false;
    try {
      await deps.fs.promises.mkdir(dir, { recursive: true });
      rollbackRm = true;
      await deps.fs.promises.writeFile(deps.path.join(dir, 'system-prompt.txt'), snippet, 'utf8');
      await deps.fs.promises.writeFile(deps.path.join(dir, 'skill.json'), JSON.stringify(manifest, null, 2), 'utf8');
      deps.stdout.write(
        `\n--- Codex / GPT CLI — copy as system instructions ---\n${snippet}\n--- end ---\n\nAlso cached under ${dir}\n`,
      );
      rollbackRm = false;
      return {
        platform: this.id,
        success: true,
        message: 'Wrote cache and printed snippet to stdout',
        pathsWritten: [deps.path.join(dir, 'system-prompt.txt'), deps.path.join(dir, 'skill.json')],
      };
    } catch (e) {
      if (rollbackRm) await rmRf(deps, dir);
      return { platform: this.id, success: false, error: e instanceof Error ? e.message : String(e) };
    }
  }

  /**
   * Removes cached snippet directory under `~/.skill-orchestrator/gpt/{name}/`.
   */
  async uninstall(
    skillName: string,
    paths: ResolvedInstallPaths,
    options: Pick<InstallOptions, 'vscodeTarget' | 'dryRun' | 'deps'>,
    deps: InstallerDeps,
  ): Promise<InstallResult> {
    const dir = this.cacheDir(paths, deps, skillName);
    if (options.dryRun) {
      return { platform: this.id, success: true, dryRun: true, message: `Would remove ${dir}` };
    }
    await rmRf(deps, dir);
    return { platform: this.id, success: true, message: `Removed ${dir}` };
  }

  /**
   * Lists cached Codex snippet folders.
   */
  async list(paths: ResolvedInstallPaths, deps: InstallerDeps): Promise<InstalledSkillEntry[]> {
    const root = deps.path.join(paths.homeDir, '.skill-orchestrator', 'gpt');
    if (!(await pathExists(deps, root))) return [];
    const out: InstalledSkillEntry[] = [];
    for (const n of await deps.fs.promises.readdir(root)) {
      const dir = deps.path.join(root, n);
      const st = await deps.fs.promises.stat(dir).catch(() => null);
      if (!st?.isDirectory()) continue;
      out.push({ name: n, platform: this.id, path: dir });
    }
    return out;
  }
}
