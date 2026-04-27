import type { ResolvedConfig } from '@skill-orchestrator/core';
import chalk from 'chalk';

export interface GlobalCliOptions {
  verbose: boolean;
  quiet: boolean;
  config?: string;
  /** When false, chalk + ora avoid color. */
  color: boolean;
}

export interface CliRuntime {
  config: ResolvedConfig;
  global: GlobalCliOptions;
}

let runtime: CliRuntime | null = null;

export function setRuntime(rt: CliRuntime): void {
  runtime = rt;
}

export function getRuntime(): CliRuntime {
  if (!runtime) {
    throw new Error('CLI runtime not initialized');
  }
  return runtime;
}

/** Apply NO_COLOR / --no-color to chalk (chalk v4). */
export function applyChalkColor(enabled: boolean): void {
  chalk.level = enabled ? 3 : 0;
}

export function logVerbose(message: string): void {
  const r = runtime;
  if (r?.global.verbose && !r.global.quiet) {
    // eslint-disable-next-line no-console
    console.error(chalk.gray(`[verbose] ${message}`));
  }
}
