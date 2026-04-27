import { confirm } from '@inquirer/prompts';
import chalk from 'chalk';
import ora from 'ora';

import { uninstallSkill } from '@skill-orchestrator/core';

import { getRuntime } from '../runtime';
import { parsePlatformFlag } from '../platform-args';
import { isUserCancelled } from '../user-cancel';

export async function runUninstallCommand(input: {
  skillName: string;
  platform?: string;
  yes: boolean;
}): Promise<void> {
  const { global: g } = getRuntime();
  const platforms = parsePlatformFlag(input.platform);
  const home = process.env.HOME ?? process.env.USERPROFILE ?? process.cwd();

  if (!input.yes) {
    if (!process.stdin.isTTY) {
      throw new Error('Non-interactive mode: pass --yes to confirm uninstall');
    }
    try {
      const ok = await confirm({
        message: `Remove skill "${input.skillName}" from ${platforms?.length ? platforms.join(', ') : 'all platforms'}?`,
        default: false,
      });
      if (!ok) {
        // eslint-disable-next-line no-console
        console.log(chalk.yellow('Cancelled.'));
        return;
      }
    } catch (e) {
      if (isUserCancelled(e)) throw e;
      throw e;
    }
  }

  const spinner = ora({
    text: `Uninstalling ${input.skillName}…`,
    isSilent: g.quiet,
    color: g.color ? 'cyan' : undefined,
  }).start();

  const results = await uninstallSkill(input.skillName, {
    platforms,
    workspaceRoot: process.cwd(),
    homeDir: home,
  });

  const failed = results.filter((r) => !r.success);
  if (failed.length > 0) {
    spinner.fail('Uninstall completed with errors');
    throw new Error(failed.map((f) => `${f.platform}: ${f.error ?? 'error'}`).join('; '));
  }

  spinner.succeed(`Uninstalled ${input.skillName}`);
}
