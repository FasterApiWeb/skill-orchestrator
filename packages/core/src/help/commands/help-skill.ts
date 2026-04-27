import type { HelpContext, HelpResponse } from '../types';

export function helpSkill(ctx: HelpContext, name: string): HelpResponse {
  const key = name.trim().toLowerCase();
  const skill = ctx.installed?.find((s) => s.name.toLowerCase() === key);
  if (!skill) {
    return {
      content: JSON.stringify(
        {
          error: 'skill_not_found',
          name,
          hint: 'Pass installed skills via HelpContext or check spelling.',
        },
        null,
        2,
      ),
      format: 'json',
    };
  }

  const guide = {
    name: skill.name,
    description: skill.description,
    status: skill.status,
    triggers: skill.triggers,
    platforms: skill.platforms,
    examplePrompt:
      skill.examplePrompt ?? `Run ${skill.name} on my current task with conservative permissions.`,
    chainsWith: skill.chainsWith ?? ['caveman', 'doc-coauthoring'],
    estimatedTime: skill.estimatedTimeMinutes ?? 2,
    troubleshooting: skill.troubleshooting ?? [
      'If the skill does not activate, verify triggers in skill.json.',
      'Re-install with `skill-orchestrator install <package>`.',
      'Check platform adapter logs for delimiter errors.',
    ],
  };

  return {
    content: JSON.stringify(guide, null, 2),
    format: 'json',
  };
}
