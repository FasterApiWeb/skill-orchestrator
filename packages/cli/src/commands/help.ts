import { HelpEngine } from '@skill-orchestrator/core';
import chalk from 'chalk';
import type { Command } from 'commander';

const COMMAND_HELP: Record<string, string> = {
  search: `Search registry sources and optionally install a result.

  skill-orchestrator search <query> [--limit N] [--source github|npm|all] [--json]

  Examples:
    skill-orchestrator search pdf reader --limit 8 --source npm`,

  install: `Install a skill by name (discovery) or from a local directory / .zip.

  skill-orchestrator install [skill-name-or-path] [options]

  Options include --platform, --dry-run, --global (VS Code target), --force, --skip-validation.`,

  uninstall: `Remove a skill from targets.

  skill-orchestrator uninstall <skill-name> [--platform <id>] [--yes]`,

  list: `List skills installed on detected adapters.

  skill-orchestrator list [--platform <id>] [--json]

  Use global -v / --verbose to include triggers and chain profile per skill.`,

  chain: `Classify intent, resolve a workflow, optionally install gaps, run a simulated pass.

  skill-orchestrator chain "<task>" [--dry-run] [--auto-install] [--platform <id>]`,

  help: `Show CLI commands or /help-style topics for a skill.

  skill-orchestrator help [command-or-skill]`,

  update: `Check for newer CLI (npm) and skill versions (npm when applicable).

  skill-orchestrator update [--check]`,

  benchmark: `Token monitor aggregates (requires usage data in the token DB).

  skill-orchestrator benchmark [--days N] [--skill <name>] [--json]`,

  doctor: `Health checks: platforms, validation sample, registry reachability, data dir permissions.`,
};

export async function runHelpCommand(program: Command, topic?: string): Promise<void> {
  if (!topic?.trim()) {
    // eslint-disable-next-line no-console
    console.log(program.helpInformation());
    return;
  }

  const key = topic.trim().toLowerCase();
  if (COMMAND_HELP[key]) {
    // eslint-disable-next-line no-console
    console.log(chalk.bold(`Help: ${key}\n`));
    // eslint-disable-next-line no-console
    console.log(COMMAND_HELP[key]);
    return;
  }

  const engine = new HelpEngine();
  // eslint-disable-next-line no-console
  console.log(await engine.render(topic));
}
