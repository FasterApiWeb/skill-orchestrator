import type { HelpContext, HelpResponse } from '../types';

/** Parse y/yes/n/no tokens after `diagnose`. */
export function parseDiagnoseAnswers(args: string[]): boolean[] {
  return args.map((a) => {
    const x = a.toLowerCase();
    if (x === 'y' || x === 'yes') return true;
    if (x === 'n' || x === 'no') return false;
    return false;
  });
}

export function helpDiagnose(_ctx: HelpContext, ynArgs: string[]): HelpResponse {
  const path = parseDiagnoseAnswers(ynArgs);

  if (path.length === 0) {
    return {
      content: [
        '## Troubleshooter (step 1/3)',
        '',
        '**Do installs fail or show “platform mismatch”?**',
        '',
        'Reply: `/help diagnose yes` or `/help diagnose no`',
      ].join('\n'),
      format: 'text',
    };
  }

  if (path.length === 1) {
    if (path[0]) {
      return {
        content: [
          '## Fix: install failures',
          '',
          '1. Run `skill-orchestrator platforms` and confirm your editor is detected.',
          '2. Re-run install with `--verbose` and check adapter stderr.',
          '3. Clear `~/.skill-orchestrator/cache` if checksum errors persist.',
        ].join('\n'),
        format: 'text',
      };
    }
    return {
      content: [
        '## Troubleshooter (step 2/3)',
        '',
        '**Does the skill never activate (no triggers firing)?**',
        '',
        'Reply: `/help diagnose no yes` or `/help diagnose no no`',
      ].join('\n'),
      format: 'text',
    };
  }

  if (path.length === 2 && !path[0]) {
    if (path[1]) {
      return {
        content: [
          '## Fix: triggers',
          '',
          '1. Open `skill.json` and verify `triggers.keywords` cover your phrasing.',
          '2. For file-based triggers, check glob case sensitivity.',
          '3. Reload the host application after editing manifests.',
        ].join('\n'),
        format: 'text',
      };
    }
    return {
      content: [
        '## Troubleshooter (step 3/3)',
        '',
        '**Do multi-step workflows stop mid-run?**',
        '',
        'Reply: `/help diagnose no no yes` or `/help diagnose no no no`',
      ].join('\n'),
      format: 'text',
    };
  }

  if (path.length >= 3 && !path[0] && !path[1]) {
    if (path[2]) {
      return {
        content: [
          '## Fix: workflows',
          '',
          '1. Validate each step with `/help <skillName>`.',
          '2. Inspect chainer `Workflow.gaps` for missing capabilities.',
          '3. Increase logging on SkillDiscovery fetches (timeouts).',
        ].join('\n'),
        format: 'text',
      };
    }
  }

  return {
    content: [
      '## General recovery',
      '',
      '- Update CLI: `npm i -g skill-orchestrator@latest`',
      '- File an issue with logs from `SKILL_ORCHESTRATOR_LOG_LEVEL=debug`.',
    ].join('\n'),
    format: 'text',
  };
}
