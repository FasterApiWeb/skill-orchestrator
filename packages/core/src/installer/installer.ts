import type { SkillManifest } from '../models/skill-manifest';

import { getSkillPlatformAdapter, listSkillPlatformAdapters } from './adapter-registry';
import { detectPlatforms } from './detector';
import type {
  InstallOptions,
  InstallResult,
  InstalledSkillEntry,
  ResolvedInstallPaths,
} from './installer-types';
import { defaultInstallerDeps } from './installer-deps';
import type { InstallerDeps } from './installer-deps';
import type { PlatformAdapterId } from './platform-adapter';
import { validateSkillPackage } from './validator';

function resolvePaths(options: InstallOptions, deps: InstallerDeps): ResolvedInstallPaths {
  return {
    packageRoot: deps.path.resolve(options.packageRoot),
    workspaceRoot: deps.path.resolve(options.workspaceRoot ?? deps.cwd()),
    homeDir: deps.path.resolve(options.homeDir ?? deps.homedir()),
  };
}

/**
 * Installs a skill package to one or more platforms (auto-detect when `platforms` omitted).
 *
 * @param manifest - Parsed `skill.json` for the package.
 * @param options - Package root, optional target list, dry-run, paths, injected deps.
 */
export async function installSkill(
  manifest: SkillManifest,
  options: InstallOptions,
): Promise<InstallResult[]> {
  const deps = options.deps ?? defaultInstallerDeps();
  const paths = resolvePaths(options, deps);

  const validation = await validateSkillPackage(paths.packageRoot, deps);
  if (!validation.valid && !options.dryRun && !options.skipValidation) {
    const msg = validation.errors.join('; ') || 'Invalid skill package';
    let failTargets: PlatformAdapterId[];
    if ((options.platforms?.length ?? 0) > 0) {
      failTargets = options.platforms!;
    } else {
      failTargets = (
        await detectPlatforms({ workspaceRoot: paths.workspaceRoot, homeDir: paths.homeDir, deps })
      )
        .filter((d) => d.detected)
        .map((d) => d.platform);
    }
    return failTargets.map((platform) => ({ platform, success: false, error: msg }));
  }

  let targets: PlatformAdapterId[];
  if ((options.platforms?.length ?? 0) > 0) {
    targets = options.platforms!;
  } else {
    const detected = await detectPlatforms({
      workspaceRoot: paths.workspaceRoot,
      homeDir: paths.homeDir,
      deps,
    });
    targets = detected.filter((d) => d.detected).map((d) => d.platform);
  }

  if (targets.length === 0) {
    return [];
  }

  const merged: InstallOptions = { ...options, deps };
  const results = await Promise.all(
    targets.map(async (platform) => {
      try {
        const adapter = getSkillPlatformAdapter(platform);
        return await adapter.install(manifest, paths, merged, deps);
      } catch (e) {
        return {
          platform,
          success: false,
          error: e instanceof Error ? e.message : String(e),
        } satisfies InstallResult;
      }
    }),
  );

  return results;
}

export interface UninstallSkillOptions {
  platforms?: PlatformAdapterId[];
  workspaceRoot?: string;
  homeDir?: string;
  vscodeTarget?: 'workspace' | 'global';
  dryRun?: boolean;
  deps?: InstallerDeps;
}

/**
 * Uninstalls a skill by name from selected or all adapters.
 */
export async function uninstallSkill(
  skillName: string,
  options?: UninstallSkillOptions,
): Promise<InstallResult[]> {
  const deps = options?.deps ?? defaultInstallerDeps();
  const paths: ResolvedInstallPaths = {
    packageRoot: deps.path.resolve('.'),
    workspaceRoot: deps.path.resolve(options?.workspaceRoot ?? deps.cwd()),
    homeDir: deps.path.resolve(options?.homeDir ?? deps.homedir()),
  };

  const targets =
    (options?.platforms?.length ?? 0) > 0
      ? options!.platforms!
      : listSkillPlatformAdapters().map((a) => a.id);

  return Promise.all(
    targets.map(async (platform) => {
      try {
        const adapter = getSkillPlatformAdapter(platform);
        return await adapter.uninstall(skillName, paths, options ?? {}, deps);
      } catch (e) {
        return {
          platform,
          success: false,
          error: e instanceof Error ? e.message : String(e),
        } satisfies InstallResult;
      }
    }),
  );
}

export interface ListInstalledOptions {
  workspaceRoot?: string;
  homeDir?: string;
  deps?: InstallerDeps;
}

/**
 * Lists installed skills for one platform, or merges all platforms when `platform` is omitted.
 */
export async function listInstalled(
  platform?: PlatformAdapterId,
  options?: ListInstalledOptions,
): Promise<InstalledSkillEntry[]> {
  const deps = options?.deps ?? defaultInstallerDeps();
  const paths: ResolvedInstallPaths = {
    packageRoot: deps.path.resolve('.'),
    workspaceRoot: deps.path.resolve(options?.workspaceRoot ?? deps.cwd()),
    homeDir: deps.path.resolve(options?.homeDir ?? deps.homedir()),
  };

  if (platform) {
    const adapter = getSkillPlatformAdapter(platform);
    return adapter.list(paths, deps);
  }

  const merged: InstalledSkillEntry[] = [];
  for (const a of listSkillPlatformAdapters()) {
    merged.push(...(await a.list(paths, deps)));
  }
  return merged;
}
