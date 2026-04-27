import fs from 'fs/promises';

import type { RankedSkillResult } from '@skill-orchestrator/core';
import { discoverSkills } from '@skill-orchestrator/core';
import chalk from 'chalk';
import ora from 'ora';
import path from 'path';

import { getRuntime } from '../runtime';
import { parsePlatformFlag } from '../platform-args';
import { resolveLocalPackagePath, materializeSkillPackage } from '../materialize';
import { installFromPackageRoot } from '../install-flow';

async function pathExists(p: string): Promise<boolean> {
  try {
    await fs.access(p);
    return true;
  } catch {
    return false;
  }
}

function normalize(s: string): string {
  return s.trim().toLowerCase();
}

async function discoverOneSkillName(
  name: string,
  cacheDbPath: string,
  token: string | undefined,
): Promise<RankedSkillResult | null> {
  const results = await discoverSkills(name, {
    cacheDbPath,
    token,
    limit: 10,
  });
  const want = normalize(name);
  const exact = results.find((r) => normalize(r.name) === want);
  if (exact) return exact;
  return results[0] ?? null;
}

export async function runInstallCommand(input: {
  skillNameOrPath?: string;
  platform?: string;
  dryRun: boolean;
  global: boolean;
  force: boolean;
  skipValidation: boolean;
}): Promise<void> {
  const { config, global: g } = getRuntime();
  const platforms = parsePlatformFlag(input.platform);
  const home = process.env.HOME ?? process.env.USERPROFILE ?? process.cwd();
  const cacheDbPath = path.join(config.storage.dataDir, 'registry.db');
  const token = process.env.GITHUB_TOKEN;

  const arg = input.skillNameOrPath?.trim();
  if (!arg) {
    throw new Error('Provide a skill name or path to a skill directory / .zip');
  }

  const looksLikePath = arg.includes('/') || arg.includes('\\') || arg.startsWith('.');
  const resolvedPath = path.resolve(arg);
  const onDisk = looksLikePath && (await pathExists(resolvedPath));

  const spinner = ora({
    text: onDisk ? `Validating local package…` : `Resolving ${arg}…`,
    color: g.color ? 'cyan' : undefined,
  }).start();

  let cleanup: (() => Promise<void>) | null = null;
  try {
    let packageRoot: string;

    if (onDisk) {
      const r = await resolveLocalPackagePath(resolvedPath);
      packageRoot = r.packageRoot;
      cleanup = r.cleanup;
    } else {
      const row = await discoverOneSkillName(arg, cacheDbPath, token);
      if (!row) {
        spinner.fail('Skill not found');
        throw new Error(`No discovery results for "${arg}"`);
      }
      spinner.text = `Materializing ${row.name}…`;
      const mat = await materializeSkillPackage(row);
      packageRoot = mat.packageRoot;
      cleanup = mat.cleanup;
    }

    spinner.text = input.dryRun ? `Dry-run install…` : `Installing…`;
    const results = await installFromPackageRoot({
      packageRoot,
      workspaceRoot: process.cwd(),
      homeDir: home,
      platforms,
      dryRun: input.dryRun,
      vscodeTarget: input.global ? 'global' : 'workspace',
      skipValidation: input.skipValidation,
    });

    if (results.length === 0) {
      spinner.warn('No platforms detected — nothing to install.');
      return;
    }

    const failed = results.filter((r) => !r.success);
    if (failed.length > 0) {
      spinner.fail('Install failed on one or more platforms');
      throw new Error(failed.map((f) => `${f.platform}: ${f.error ?? 'error'}`).join('; '));
    }

    spinner.succeed(input.dryRun ? 'Dry-run completed' : 'Installed');
    if (!g.quiet) {
      for (const r of results) {
        const msg = [r.message, ...(r.pathsWritten ?? []).slice(0, 2).map((p) => chalk.dim(p))].filter(Boolean);
        // eslint-disable-next-line no-console
        console.log(`  ${r.platform}: ${msg.join(' ')}`);
      }
    }
  } finally {
    if (cleanup) {
      await cleanup().catch(() => {});
    }
  }

  if (input.force) {
    // Reserved for future overwrite semantics; installers handle upgrades internally.
  }
}
