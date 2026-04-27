import type { HelpContext, HelpResponse } from '../types';

export function helpSkills(ctx: HelpContext): HelpResponse {
  const installed = ctx.installed ?? [];
  if (installed.length === 0) {
    return {
      content:
        'No installed skills in context. Run the CLI with a populated registry or pass `installed` in HelpContext.\n\nExample: `skill-orchestrator list`',
      format: 'text',
    };
  }

  const byPlatform = new Map<string, typeof installed>();
  for (const s of installed) {
    const plats = s.platforms.length > 0 ? s.platforms : ['(unknown)'];
    for (const p of plats) {
      const list = byPlatform.get(p) ?? [];
      list.push(s);
      byPlatform.set(p, list);
    }
  }

  const lines: string[] = ['## Installed skills by platform', ''];
  for (const [plat, skills] of [...byPlatform.entries()].sort((a, b) => a[0].localeCompare(b[0]))) {
    lines.push(`### ${plat}`);
    for (const s of skills) {
      lines.push(`- **${s.name}** — ${s.status}`);
    }
    lines.push('');
  }

  return { content: lines.join('\n'), format: 'text' };
}
