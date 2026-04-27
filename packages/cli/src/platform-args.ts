import type { PlatformAdapterId } from '@skill-orchestrator/core';

const MAP: Record<string, PlatformAdapterId> = {
  'claude-code': 'claude-code',
  vscode: 'vscode',
  cursor: 'cursor',
  codex: 'codex',
  windsurf: 'windsurf',
  replit: 'replit',
};

/** Returns `undefined` when `all` or omitted (install to all detected). */
export function parsePlatformFlag(value: string | undefined): PlatformAdapterId[] | undefined {
  if (value === undefined || value === '' || value === 'all') {
    return undefined;
  }
  const id = MAP[value];
  if (!id) {
    throw new Error(
      `Invalid --platform "${value}". Expected: all | ${Object.keys(MAP).join(' | ')}`,
    );
  }
  return [id];
}
