import { PlatformMismatchError } from '../errors';

import type { PlatformAdapterId } from './platform-adapter';
import type { SkillPlatformAdapter } from './installer-types';
import { ClaudeAiAdapter } from './adapters/claude-ai-adapter';
import { ClaudeCodeAdapter } from './adapters/claude-code-adapter';
import { CodexAdapter } from './adapters/codex-adapter';
import { CursorAdapter } from './adapters/cursor-adapter';
import { ReplitAdapter } from './adapters/replit-adapter';
import { VsCodeAdapter } from './adapters/vscode-adapter';
import { WindsurfAdapter } from './adapters/windsurf-adapter';

const all: SkillPlatformAdapter[] = [
  new ClaudeAiAdapter(),
  new ClaudeCodeAdapter(),
  new VsCodeAdapter(),
  new CursorAdapter(),
  new CodexAdapter(),
  new WindsurfAdapter(),
  new ReplitAdapter(),
];

const byId = new Map<PlatformAdapterId, SkillPlatformAdapter>(all.map((a) => [a.id, a]));

/**
 * Returns the adapter implementation for a platform id.
 */
export function getSkillPlatformAdapter(id: PlatformAdapterId): SkillPlatformAdapter {
  const a = byId.get(id);
  if (!a) throw new PlatformMismatchError(`Unknown platform adapter: ${id}`, { id });
  return a;
}

/**
 * All registered platform adapters (stable order).
 */
export function listSkillPlatformAdapters(): SkillPlatformAdapter[] {
  return [...all];
}
