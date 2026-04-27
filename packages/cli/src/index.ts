#!/usr/bin/env node
import { readFileSync } from 'fs';
import path from 'path';

import { discoverSkills } from '@skill-orchestrator/core';
import chalk from 'chalk';
import { Command } from 'commander';

import { loadCliConfig } from './config-load';
import { getRuntime } from './runtime';
import { runBenchmarkCommand } from './commands/benchmark';
import { runChainCommand } from './commands/chain';
import { runDoctorCommand } from './commands/doctor';
import { runHelpCommand } from './commands/help';
import { runInstallCommand } from './commands/install';
import { runListCommand } from './commands/list';
import { runSearchCommand } from './commands/search';
import { runUninstallCommand } from './commands/uninstall';
import { runUpdateCommand } from './commands/update';
import { applyChalkColor, setRuntime, type GlobalCliOptions } from './runtime';
import { isUserCancelled } from './user-cancel';

function readPackageVersion(): string {
  try {
    const raw = readFileSync(path.join(__dirname, '..', 'package.json'), 'utf8');
    const j = JSON.parse(raw) as { version?: string };
    return j.version ?? '0.0.0-development';
  } catch {
    return '0.0.0-development';
  }
}

function noColorFromEnv(): boolean {
  return 'NO_COLOR' in process.env;
}

const program = new Command();

program
  .name('skill-orchestrator')
  .description('Discover, install, chain, and monitor AI skills across platforms.')
  .version(readPackageVersion())
  .option('-v, --verbose', 'verbose diagnostics', false)
  .option('-q, --quiet', 'minimal output', false)
  .option('--no-color', 'disable ANSI colors', false)
  .option('-c, --config <path>', 'path to global configuration JSON');

program.hook('preAction', async (thisCommand) => {
  const g = thisCommand.optsWithGlobals();
  const useColor = !g.noColor && !noColorFromEnv();
  applyChalkColor(useColor);
  const configPath = typeof g.config === 'string' ? g.config : undefined;
  const config = await loadCliConfig(configPath);
  const global: GlobalCliOptions = {
    verbose: Boolean(g.verbose),
    quiet: Boolean(g.quiet),
    config: configPath,
    color: useColor,
  };
  setRuntime({ config, global });
});

program
  .command('search')
  .description('Search for skills and optionally install one')
  .argument('<query>', 'search text')
  .option('-l, --limit <n>', 'max rows to show (1–10)', '10')
  .option('-s, --source <source>', 'github | npm | all', 'all')
  .option('--json', 'print JSON results', false)
  .action(async (query: string, opts: { limit: string; source: string; json: boolean }) => {
    const { config, global } = getRuntime();
    const limit = Math.min(10, Math.max(1, Number(opts.limit) || 10));
    const cacheDbPath = path.join(config.storage.dataDir, 'registry.db');
    const source = opts.source as 'github' | 'npm' | 'all';
    if (!['github', 'npm', 'all'].includes(source)) {
      throw new Error('--source must be github, npm, or all');
    }
    const discoverLimit = Math.min(10, Math.max(5, limit));
    if (!global.quiet) {
      // eslint-disable-next-line no-console
      console.error(chalk.dim(`Discovering (cap ${discoverLimit})…`));
    }
    const results = await discoverSkills(query, {
      limit: discoverLimit,
      cacheDbPath,
      token: process.env.GITHUB_TOKEN,
    });
    await runSearchCommand({ query, results, limit, source, json: opts.json });
  });

program
  .command('install')
  .description('Install a skill by name or from a local path / .zip')
  .argument('[skill-name-or-path]', 'registry name or filesystem path')
  .option(
    '-p, --platform <platforms>',
    'all | claude-code | vscode | cursor | codex | windsurf | replit',
    'all',
  )
  .option('--dry-run', 'validate/plan without writing', false)
  .option('--global', 'prefer global VS Code/Cursor targets when applicable', false)
  .option('--force', 'reserved for future overwrite behavior', false)
  .option('--skip-validation', 'install even if package validation fails', false)
  .action(
    async (
      name: string | undefined,
      opts: { platform: string; dryRun: boolean; global: boolean; force: boolean; skipValidation: boolean },
    ) => {
      await runInstallCommand({
        skillNameOrPath: name,
        platform: opts.platform,
        dryRun: opts.dryRun,
        global: opts.global,
        force: opts.force,
        skipValidation: opts.skipValidation,
      });
    },
  );

program
  .command('uninstall')
  .description('Remove an installed skill')
  .argument('<skill-name>', 'skill name')
  .option(
    '-p, --platform <platforms>',
    'all | claude-code | vscode | cursor | codex | windsurf | replit',
    'all',
  )
  .option('-y, --yes', 'skip confirmation', false)
  .action(async (skillName: string, opts: { platform: string; yes: boolean }) => {
    await runUninstallCommand({ skillName, platform: opts.platform, yes: opts.yes });
  });

program
  .command('list')
  .description('List installed skills by platform (use global -v for triggers + chain profile)')
  .option(
    '-p, --platform <platforms>',
    'all | claude-code | vscode | cursor | codex | windsurf | replit',
    'all',
  )
  .option('--json', 'machine-readable output', false)
  .action(async (opts: { platform: string; json: boolean }) => {
    const { global } = getRuntime();
    await runListCommand({
      platform: opts.platform,
      json: opts.json,
      verbose: global.verbose,
    });
  });

program
  .command('chain')
  .description('Plan a workflow from a natural-language task')
  .argument('<task-description>', 'what you want to accomplish')
  .option('--dry-run', 'show plan only; no installs or execution', false)
  .option('--auto-install', 'install first candidate for gaps without prompts', false)
  .option(
    '-p, --platform <platforms>',
    'all | claude-code | vscode | cursor | codex | windsurf | replit',
    'all',
  )
  .action(
    async (
      task: string,
      opts: { dryRun: boolean; autoInstall: boolean; platform: string },
    ) => {
      await runChainCommand({
        taskDescription: task,
        dryRun: opts.dryRun,
        autoInstall: opts.autoInstall,
        platform: opts.platform,
      });
    },
  );

program
  .command('help')
  .description('Show help for the CLI, a command, or a skill topic')
  .argument('[command-or-skill]', 'command name or help topic')
  .action(async (topic?: string) => {
    await runHelpCommand(program, topic);
  });

program
  .command('update')
  .description('Check for CLI and skill updates via npm')
  .option('--check', 'report only; do not install', false)
  .action(async (opts: { check: boolean }) => {
    await runUpdateCommand({ check: opts.check });
  });

program
  .command('benchmark')
  .description('Show token monitor stats for recent usage')
  .option('-d, --days <n>', 'history window in days', '7')
  .option('--skill <name>', 'filter historical rows to one skill')
  .option('--json', 'machine-readable output', false)
  .action(async (opts: { days: string; skill?: string; json: boolean }) => {
    const days = Math.min(365, Math.max(1, Number(opts.days) || 7));
    await runBenchmarkCommand({ days, skill: opts.skill, json: opts.json });
  });

program
  .command('doctor')
  .description('Run health checks for this environment')
  .action(async () => {
    await runDoctorCommand();
  });

process.on('SIGINT', () => {
  // eslint-disable-next-line no-console
  console.error(chalk.yellow('\nInterrupted.'));
  process.exit(2);
});

program
  .parseAsync(process.argv)
  .catch((err: unknown) => {
    if (isUserCancelled(err)) {
      // eslint-disable-next-line no-console
      console.error(chalk.yellow('Cancelled.'));
      process.exitCode = 2;
      return;
    }
    // eslint-disable-next-line no-console
    console.error(chalk.red(err instanceof Error ? err.message : String(err)));
    process.exitCode = 1;
  });
