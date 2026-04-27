import { helpBenchmark } from './commands/help-benchmark';
import { helpDiagnose } from './commands/help-diagnose';
import { helpInstall } from './commands/help-install';
import { helpNovice } from './commands/help-novice';
import { helpPlatforms } from './commands/help-platforms';
import { helpRoot } from './commands/help-root';
import { helpSearch } from './commands/help-search';
import { helpSkill } from './commands/help-skill';
import { helpSkills } from './commands/help-skills';
import { helpWorkflows } from './commands/help-workflows';
import type { HelpContext, HelpResponse } from './types';

export const HELP_SUBCOMMANDS = [
  'skills',
  'install',
  'platforms',
  'workflows',
  'search',
  'diagnose',
  'novice',
  'benchmark',
  'topics',
] as const;

export type HelpSubcommand = (typeof HELP_SUBCOMMANDS)[number];

function isSubcommand(head: string): head is HelpSubcommand {
  return (HELP_SUBCOMMANDS as readonly string[]).includes(head);
}

/**
 * Dispatch `/help` arguments to the appropriate handler.
 * First token is the subcommand or a skill name for `/help <name>`.
 */
export async function handleHelp(args: string[], ctx: HelpContext = {}): Promise<HelpResponse> {
  const a = args.map((x) => x.trim()).filter(Boolean);
  if (a.length === 0) {
    return helpRoot(ctx);
  }

  const head = a[0].toLowerCase();

  if (head === 'topics') {
    return helpRoot(ctx);
  }

  if (isSubcommand(head)) {
    switch (head) {
      case 'skills':
        return helpSkills(ctx);
      case 'install':
        return helpInstall(ctx);
      case 'platforms':
        return helpPlatforms(ctx);
      case 'workflows':
        return helpWorkflows(ctx);
      case 'search':
        return helpSearch(ctx, a.slice(1).join(' '));
      case 'diagnose':
        return helpDiagnose(ctx, a.slice(1));
      case 'novice':
        return helpNovice(ctx);
      case 'benchmark':
        return helpBenchmark(ctx);
      default:
        return helpRoot(ctx);
    }
  }

  return helpSkill(ctx, a[0]);
}
