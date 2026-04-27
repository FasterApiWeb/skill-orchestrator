import type { HelpContext, HelpResponse } from '../types';

export function helpNovice(_ctx: HelpContext): HelpResponse {
  const content = [
    '# Welcome to skill-orchestrator',
    '',
    'This tool helps you **find**, **install**, and **chain** small “skills” that extend AI assistants.',
    '',
    '1. **Discover** skills that match your task (search the registry).',
    '2. **Install** them into your editor or agent (Claude, VS Code, Cursor, …).',
    '3. **Chain** several skills together when one step feeds the next.',
    '',
    'Try:',
    '- `/help install` — how installs work on your machine',
    '- `/help platforms` — where skills can live',
    '- `/help workflows` — ready-made chains',
    '',
    'When you are comfortable, use `/help benchmark` to see how fast discovery runs.',
  ].join('\n');

  return { content, format: 'text' };
}
