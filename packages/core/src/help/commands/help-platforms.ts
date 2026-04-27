import type { HelpContext, HelpResponse } from '../types';

const DEFAULT_MATRIX: { id: string; label: string; supported: boolean; notes?: string }[] = [
  { id: 'claude-code', label: 'Claude Code', supported: true },
  { id: 'vscode', label: 'VS Code (workspace)', supported: true },
  { id: 'vscode-global', label: 'VS Code (global)', supported: true },
  { id: 'cursor', label: 'Cursor', supported: true },
  { id: 'windsurf', label: 'Windsurf', supported: true },
  { id: 'codex', label: 'OpenAI Codex CLI', supported: true },
  { id: 'replit', label: 'Replit', supported: true },
  { id: 'claude-ai', label: 'Claude.ai export', supported: true },
];

export function helpPlatforms(ctx: HelpContext): HelpResponse {
  const rows = ctx.platforms && ctx.platforms.length > 0 ? ctx.platforms : DEFAULT_MATRIX;
  const lines = [
    '| Platform | Supported | Notes |',
    '| --- | --- | --- |',
    ...rows.map((r) => `| ${r.label} | ${r.supported ? 'yes' : 'no'} | ${r.notes ?? '—'} |`),
  ];
  return { content: lines.join('\n'), format: 'table' };
}
