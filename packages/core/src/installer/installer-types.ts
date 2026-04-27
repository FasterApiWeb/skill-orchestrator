import type { SkillManifest } from '../models/skill-manifest';

import type { InstallerDeps } from './installer-deps';
import type { PlatformAdapterId } from './platform-adapter';

/**
 * One detected host environment (CLI binary, config dir, or env signal).
 */
export interface DetectedPlatform {
  platform: PlatformAdapterId;
  version?: string;
  installPath?: string;
  detected: boolean;
}

/**
 * Options for installing a skill package from disk into one or more hosts.
 */
export interface InstallOptions {
  /** Directory containing at least `SKILL.md` and optional `references/`, `skill.json`. */
  packageRoot: string;
  workspaceRoot?: string;
  homeDir?: string;
  dryRun?: boolean;
  /** For VS Code: workspace-local `.vscode/skills` vs global extension bundle. */
  vscodeTarget?: 'workspace' | 'global';
  /** If set, only these platforms are targeted; otherwise {@link detectPlatforms} is used. */
  platforms?: PlatformAdapterId[];
  /** When true, skip {@link validateSkillPackage} and install despite validation errors. */
  skipValidation?: boolean;
  /** Injected filesystem / process (tests). */
  deps?: InstallerDeps;
}

/**
 * Outcome of an install, uninstall, or no-op attempt for a single platform.
 */
export interface InstallResult {
  platform: PlatformAdapterId;
  success: boolean;
  dryRun?: boolean;
  message?: string;
  error?: string;
  pathsWritten?: string[];
  /** When an upgrade replaced an existing tree, the backup path (if any). */
  backupPath?: string;
}

/**
 * A skill believed to be installed for a given platform.
 */
export interface InstalledSkillEntry {
  name: string;
  platform: PlatformAdapterId;
  path: string;
  version?: string;
}

/**
 * Result of static analysis on a skill package directory.
 */
export interface ValidationResult {
  valid: boolean;
  warnings: string[];
  errors: string[];
  securityFlags: string[];
}

/** Resolved absolute paths used during install. */
export interface ResolvedInstallPaths {
  packageRoot: string;
  workspaceRoot: string;
  homeDir: string;
}

/** Options for {@link detectPlatforms}. */
export interface DetectorOptions {
  workspaceRoot?: string;
  homeDir?: string;
  env?: NodeJS.ProcessEnv;
  deps?: InstallerDeps;
}

/** Internal adapter contract (install / uninstall / list). */
export interface SkillPlatformAdapter {
  readonly id: PlatformAdapterId;
  install(manifest: SkillManifest, paths: ResolvedInstallPaths, options: InstallOptions, deps: InstallerDeps): Promise<InstallResult>;
  uninstall(
    skillName: string,
    paths: ResolvedInstallPaths,
    options: Pick<InstallOptions, 'vscodeTarget' | 'dryRun' | 'deps'>,
    deps: InstallerDeps,
  ): Promise<InstallResult>;
  list(paths: ResolvedInstallPaths, deps: InstallerDeps): Promise<InstalledSkillEntry[]>;
}
