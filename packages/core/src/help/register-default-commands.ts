import type { HelpEngine } from './help-engine';

/**
 * @deprecated Help topics are served by `handleHelp`; registration is a no-op.
 * Retained so `registerDefaultHelpCommands(engine)` callers keep compiling.
 */
export function registerDefaultHelpCommands(_engine: HelpEngine): void {
  /* centralized in ./engine.ts */
}
