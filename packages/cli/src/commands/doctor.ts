import fs from 'fs/promises';
import path from 'path';

import {
  detectPlatforms,
  listInstalled,
  validateSkillPackage,
} from '@skill-orchestrator/core';
import chalk from 'chalk';

import { getRuntime } from '../runtime';

export async function runDoctorCommand(): Promise<void> {
  const { config, global: g } = getRuntime();
  const issues: { level: 'error' | 'warn'; msg: string; fix?: string }[] = [];

  const cwd = process.cwd();
  const { HOME, USERPROFILE } = process.env;
  const home = HOME ?? USERPROFILE ?? cwd;

  const platforms = await detectPlatforms({ workspaceRoot: cwd, homeDir: home });
  const detected = platforms.filter((p) => p.detected);
  if (detected.length === 0) {
    issues.push({
      level: 'warn',
      msg: 'No agent platforms detected in this workspace/home.',
      fix: 'Install Cursor, VS Code, Claude Code, or set SKILL_ORCHESTRATOR_* paths as needed.',
    });
  } else if (!g.quiet) {
    // eslint-disable-next-line no-console
    console.log(chalk.green(`Platforms detected: ${detected.map((p) => p.platform).join(', ')}`));
  }

  const { dataDir } = config.storage;
  try {
    await fs.access(dataDir);
    const probe = path.join(dataDir, '.doctor-write-test');
    await fs.writeFile(probe, 'ok', 'utf8');
    await fs.rm(probe, { force: true });
  } catch {
    issues.push({
      level: 'error',
      msg: `Cannot read/write data directory: ${dataDir}`,
      fix: 'Fix permissions or set SKILL_ORCHESTRATOR_DATA_DIR to a writable path.',
    });
  }

  const entries = await listInstalled(undefined, { workspaceRoot: cwd, homeDir: home });
  if (entries.length > 0) {
    const sample = entries[0];
    const v = await validateSkillPackage(sample.path);
    if (!v.valid) {
      issues.push({
        level: 'warn',
        msg: `Sample skill "${sample.name}" at ${sample.path} failed validation: ${v.errors.join('; ')}`,
        fix: 'Reinstall the skill or fix SKILL.md / skill.json in that folder.',
      });
    } else if (!g.quiet) {
      // eslint-disable-next-line no-console
      console.log(chalk.green(`Validated sample skill package: ${sample.name}`));
    }
  }

  const registryUrl = config.registry.url;
  try {
    const ac = new AbortController();
    const t = setTimeout(() => ac.abort(), config.registry.timeoutMs ?? 10_000);
    try {
      const res = await fetch(registryUrl, { method: 'GET', signal: ac.signal });
      if (!res.ok) {
        issues.push({
          level: 'warn',
          msg: `Registry HEAD ${registryUrl} returned ${res.status}`,
          fix: 'Check network, proxy settings (SKILL_ORCHESTRATOR_PROXY_URL), or registry URL.',
        });
      }
    } finally {
      clearTimeout(t);
    }
  } catch {
    issues.push({
      level: 'warn',
      msg: `Could not reach registry at ${registryUrl}`,
      fix: 'Verify connectivity or use offline/cache mode where supported.',
    });
  }

  if (issues.length === 0) {
    // eslint-disable-next-line no-console
    console.log(chalk.green('Doctor: no issues found.'));
    return;
  }

  for (const i of issues) {
    const color = i.level === 'error' ? chalk.red : chalk.yellow;
    // eslint-disable-next-line no-console
    console.log(color(`[${i.level}] ${i.msg}`));
    if (i.fix) {
      // eslint-disable-next-line no-console
      console.log(chalk.dim(`  Fix: ${i.fix}`));
    }
  }

  const hasErr = issues.some((x) => x.level === 'error');
  if (hasErr) {
    process.exitCode = 1;
  }
}
