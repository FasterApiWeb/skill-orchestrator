import type { RankedSkillResult } from '@skill-orchestrator/core';
import { input as promptLine } from '@inquirer/prompts';
import chalk from 'chalk';
import ora from 'ora';
import path from 'path';

import { getRuntime, logVerbose } from '../runtime';
import { materializeSkillPackage } from '../materialize';
import { installFromPackageRoot } from '../install-flow';
import { isUserCancelled } from '../user-cancel';

function filterBySource(rows: RankedSkillResult[], source: 'github' | 'npm' | 'all'): RankedSkillResult[] {
  if (source === 'all') return rows;
  return rows.filter((r) => r.source === source);
}

function pad(s: string, w: number): string {
  const t = s.length > w ? `${s.slice(0, w - 1)}…` : s;
  return t.padEnd(w);
}

function printTable(results: RankedSkillResult[], c: typeof chalk): void {
  const hdr = `${pad('#', 3)} ${pad('Name', 14)} ${pad('Source', 8)} ${pad('Stars', 6)} ${pad('Description', 24)} ${'Install'}`;
  // eslint-disable-next-line no-console
  console.log(c.dim(hdr));
  results.forEach((item, i) => {
    const line = `${pad(String(i + 1), 3)} ${pad(item.name, 14)} ${pad(item.source, 8)} ${pad(String(item.stars), 6)} ${pad(item.description.replace(/\s+/g, ' '), 24)} ${item.installCmd}`;
    // eslint-disable-next-line no-console
    console.log(line);
  });
}

export async function runSearchCommand(opts: {
  query: string;
  results: RankedSkillResult[];
  limit: number;
  source: 'github' | 'npm' | 'all';
  json: boolean;
}): Promise<void> {
  const { config, global } = getRuntime();
  const filtered = filterBySource(opts.results, opts.source).slice(0, opts.limit);

  if (opts.json) {
    // eslint-disable-next-line no-console
    console.log(JSON.stringify(filtered, null, 2));
    return;
  }

  if (filtered.length === 0) {
    // eslint-disable-next-line no-console
    console.log(chalk.yellow('No skills found for this query and source filter.'));
    return;
  }

  printTable(filtered, chalk);

  if (!process.stdin.isTTY || global.quiet) {
    return;
  }

  let choice: string;
  try {
    choice = await promptLine({
      message: `Install which? (1-${filtered.length}, or "none")`,
      default: 'none',
    });
  } catch (e: unknown) {
    if (isUserCancelled(e)) throw e;
    throw e instanceof Error ? e : new Error(String(e));
  }

  const t = choice.trim().toLowerCase();
  if (t === '' || t === 'none' || t === 'n') {
    logVerbose('No install selected.');
    return;
  }

  const n = Number(t);
  if (!Number.isInteger(n) || n < 1 || n > filtered.length) {
    throw new Error(`Invalid selection: ${choice}`);
  }

  const picked = filtered[n - 1];
  const spinner = ora({
    text: `Preparing ${picked.name}…`,
    color: global.color ? 'cyan' : undefined,
  }).start();
  let cleanup: (() => Promise<void>) | null = null;
  try {
    const { packageRoot, cleanup: c } = await materializeSkillPackage(picked);
    cleanup = c;
    spinner.text = `Installing ${picked.name} to detected platforms…`;
    const home = process.env.HOME ?? process.env.USERPROFILE ?? process.cwd();
    const results = await installFromPackageRoot({
      packageRoot,
      workspaceRoot: process.cwd(),
      homeDir: home,
    });
    const failed = results.filter((r) => !r.success);
    if (failed.length > 0) {
      spinner.fail('Install finished with errors');
      throw new Error(failed.map((f) => `${f.platform}: ${f.error ?? 'error'}`).join('; '));
    }
    spinner.succeed(`Installed ${picked.name}`);
  } catch (e) {
    spinner.fail('Install failed');
    throw e;
  } finally {
    if (cleanup) {
      await cleanup().catch(() => {});
    }
  }

  logVerbose(`Cache DB: ${path.join(config.storage.dataDir, 'registry.db')}`);
}
