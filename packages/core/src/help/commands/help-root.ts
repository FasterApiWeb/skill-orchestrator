import type { HelpContext, HelpResponse } from '../types';

const COMMAND_ROWS: { cmd: string; description: string }[] = [
  { cmd: '/help', description: 'List all commands (this screen)' },
  { cmd: '/help skills', description: 'Installed skills grouped by platform' },
  { cmd: '/help <name>', description: 'Full guide for one skill' },
  { cmd: '/help install', description: 'Per-platform install instructions' },
  { cmd: '/help platforms', description: 'Support matrix for editors and agents' },
  { cmd: '/help workflows', description: 'Pre-built skill chains by role' },
  {
    cmd: '/help search <query>',
    description: 'Search the skill registry (needs discovery context)',
  },
  {
    cmd: '/help diagnose [y|n]...',
    description: 'Interactive troubleshooter (up to 3 yes/no steps)',
  },
  { cmd: '/help novice', description: 'Plain-English onboarding' },
  { cmd: '/help benchmark', description: 'Performance metrics snapshot' },
  { cmd: '/help topics', description: 'Alias for command list' },
];

export function helpRoot(_ctx: HelpContext): HelpResponse {
  const header = '# skill-orchestrator help\n\nUsage: `/help` or `/help <topic>`\n';
  const lines = COMMAND_ROWS.map((r) => `| ${r.cmd} | ${r.description} |`);
  const table = ['| Command | Description |', '| --- | --- |', ...lines].join('\n');
  return {
    content: `${header}\n${table}`,
    format: 'table',
  };
}
