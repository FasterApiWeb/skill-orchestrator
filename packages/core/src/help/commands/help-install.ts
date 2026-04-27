import type { HelpContext, HelpResponse } from '../types';

export function helpInstall(_ctx: HelpContext): HelpResponse {
  const content = [
    '# Install skills per platform',
    '',
    '## Claude Code',
    '- Use `skill-orchestrator install <path-or-name>` from the project root.',
    '- Skills land under project skills; restart the session if hooks do not pick them up.',
    '',
    '## VS Code (workspace / global)',
    '- Workspace: `.vscode/mcp.json` or skills folder under workspace.',
    '- Global: user settings merge; prefer workspace for team consistency.',
    '',
    '## Cursor / Windsurf',
    '- Markdown-delimited blocks in `.cursor/rules` or vendor-specific skill dirs.',
    '- After install, run `/help platforms` for delimiter reference.',
    '',
    '## Codex / CLI agents',
    '- Stdout instructions + cache path; strip bash heredocs when pasting.',
    '',
    '## Replit',
    '- Marker-based injection into `.replit` or repl skills namespace.',
    '',
    '## Claude.ai (export)',
    '- Export produces a portable bundle; import via product UI.',
  ].join('\n');

  return { content, format: 'text' };
}
