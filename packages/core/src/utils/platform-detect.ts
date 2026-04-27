import { existsSync } from 'fs';
import path from 'path';

import type { PlatformAdapterId } from '../installer/platform-adapter';

/**
 * Fast synchronous hint of likely adapters from filesystem markers (no `which`, no env).
 * For full detection use {@link detectPlatforms} from `../installer/detector`.
 */
export function listSyncedPlatformHints(workspaceRoot: string, homeDir: string): PlatformAdapterId[] {
  const found = new Set<PlatformAdapterId>();
  if (existsSync(path.join(homeDir, '.claude'))) found.add('claude-code');
  if (existsSync(path.join(workspaceRoot, '.vscode'))) found.add('vscode');
  if (existsSync(path.join(workspaceRoot, '.cursorrules'))) found.add('cursor');
  if (existsSync(path.join(homeDir, '.skill-orchestrator', 'gpt'))) found.add('codex');
  if (existsSync(path.join(workspaceRoot, '.windsurfrules'))) found.add('windsurf');
  if (existsSync(path.join(workspaceRoot, '.replit'))) found.add('replit');
  if (existsSync(path.join(homeDir, '.skill-orchestrator', 'export', 'claude-ai'))) found.add('claude-ai');
  return [...found];
}
