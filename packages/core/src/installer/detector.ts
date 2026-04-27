import { execFile } from 'child_process';
import { promisify } from 'util';

import type { DetectedPlatform, DetectorOptions } from './installer-types';
import type { PlatformAdapterId } from './platform-adapter';
import type { InstallerDeps } from './installer-deps';
import { defaultInstallerDeps } from './installer-deps';
import { pathExists } from './installer-fs-utils';

const execFileAsync = promisify(execFile);

async function tryVersion(bin: string, args: string[]): Promise<string | undefined> {
  try {
    const { stdout } = await execFileAsync(bin, args, { encoding: 'utf8', timeout: 5000 });
    const line = stdout.trim().split(/\r?\n/)[0]?.trim();
    return line || undefined;
  } catch {
    return undefined;
  }
}

function entry(platform: PlatformAdapterId, detected: boolean, installPath?: string, version?: string): DetectedPlatform {
  return { platform, detected, installPath, version };
}

/**
 * Detects locally installed skill host platforms (CLIs, config dirs, workspace markers, env).
 *
 * @param options - Workspace root, home, env, and optional injected deps.
 */
export async function detectPlatforms(options?: DetectorOptions): Promise<DetectedPlatform[]> {
  const deps: InstallerDeps = options?.deps ?? defaultInstallerDeps();
  const home = deps.path.resolve(options?.homeDir ?? deps.homedir());
  const workspace = deps.path.resolve(options?.workspaceRoot ?? deps.cwd());
  const env = options?.env ?? deps.env;

  const out: DetectedPlatform[] = [];

  const claudeBin = await deps.which('claude');
  const claudeDir = deps.path.join(home, '.claude');
  const claudeOk = Boolean(claudeBin) || (await pathExists(deps, claudeDir));
  out.push(
    entry(
      'claude-code',
      claudeOk,
      claudeBin ?? (claudeOk ? claudeDir : undefined),
      claudeBin ? await tryVersion(claudeBin, ['--version']) : undefined,
    ),
  );

  const codeBin = await deps.which('code');
  const vscodeDir = deps.path.join(home, '.vscode');
  const vscodeOk = Boolean(codeBin) || (await pathExists(deps, vscodeDir));
  out.push(
    entry(
      'vscode',
      vscodeOk,
      codeBin ?? (vscodeOk ? vscodeDir : undefined),
      codeBin ? await tryVersion(codeBin, ['--version']) : undefined,
    ),
  );

  const cursorBin = await deps.which('cursor');
  const cursorHome = deps.path.join(home, '.cursor');
  const cursorRulesWs = deps.path.join(workspace, '.cursorrules');
  const cursorOk = Boolean(cursorBin) || (await pathExists(deps, cursorHome)) || (await pathExists(deps, cursorRulesWs));
  out.push(
    entry(
      'cursor',
      cursorOk,
      cursorBin ?? (await pathExists(deps, cursorRulesWs) ? cursorRulesWs : cursorHome),
      cursorBin ? await tryVersion(cursorBin, ['--version']) : undefined,
    ),
  );

  const windsurfBin = await deps.which('windsurf');
  const windsurfRules = deps.path.join(workspace, '.windsurfrules');
  const windsurfOk = Boolean(windsurfBin) || (await pathExists(deps, windsurfRules));
  out.push(
    entry(
      'windsurf',
      windsurfOk,
      windsurfBin ?? (await pathExists(deps, windsurfRules) ? windsurfRules : undefined),
      windsurfBin ? await tryVersion(windsurfBin, ['--version']) : undefined,
    ),
  );

  const codexBin = await deps.which('codex');
  const codexOk = Boolean(env.OPENAI_API_KEY) && Boolean(codexBin);
  out.push(
    entry(
      'codex',
      codexOk,
      codexBin ?? undefined,
      codexBin ? await tryVersion(codexBin, ['--version']) : undefined,
    ),
  );

  const replitOk = Boolean(env.REPL_ID);
  out.push(entry('replit', replitOk, replitOk ? workspace : undefined, undefined));

  const exportAi = deps.path.join(home, '.skill-orchestrator', 'export', 'claude-ai');
  const claudeAiOk = await pathExists(deps, exportAi);
  out.push(entry('claude-ai', claudeAiOk, claudeAiOk ? exportAi : undefined, undefined));

  return out;
}
