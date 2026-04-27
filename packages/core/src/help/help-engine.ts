import { formatHelpResponse } from './formatters';
import { handleHelp, HELP_SUBCOMMANDS } from './engine';
import type { HelpContext, HelpOutputTarget } from './types';

export interface HelpCommand {
  name: string;
  summary: string;
  run: () => string;
}

/**
 * Context-aware /help dispatcher. Prefer `handleHelp` for full `{ content, format }` responses.
 */
export class HelpEngine {
  private ctx: HelpContext = {};

  constructor(initial?: HelpContext) {
    if (initial) this.ctx = { ...initial };
  }

  setContext(partial: Partial<HelpContext>): void {
    this.ctx = { ...this.ctx, ...partial };
  }

  getContext(): HelpContext {
    return { ...this.ctx };
  }

  register(_command: HelpCommand): void {
    /* Legacy no-op: commands are centralized in handleHelp. */
  }

  listTopics(): string[] {
    return [...HELP_SUBCOMMANDS].sort();
  }

  describe(topic: string): string | null {
    const t = topic.toLowerCase();
    const map: Record<string, string> = {
      skills: 'Installed skills per platform',
      install: 'Per-platform install guide',
      platforms: 'Support matrix',
      workflows: 'Pre-built chains',
      search: 'Registry search',
      diagnose: 'Interactive troubleshooter',
      novice: 'Onboarding',
      benchmark: 'Performance metrics',
      topics: 'List commands',
    };
    return map[t] ?? (t ? `Skill guide: ${topic}` : null);
  }

  /**
   * @param topic - slash-style topic without leading slash (e.g. `search pdf`)
   */
  async render(topic?: string, target: HelpOutputTarget = 'terminal'): Promise<string> {
    const args = topic ? topic.trim().split(/\s+/).filter(Boolean) : [];
    const res = await handleHelp(args, this.ctx);
    return formatHelpResponse(res, target);
  }

  suggest(partial: string): string[] {
    const p = partial.toLowerCase();
    return this.listTopics().filter((t) => t.startsWith(p));
  }
}
