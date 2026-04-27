import fs from 'fs/promises';
import path from 'path';

import type { InstalledSkillEntry, PlatformAdapterId } from '@skill-orchestrator/core';
import {
  listInstalled,
  parseSkillManifestJson,
  resolvedSkillFromManifest,
} from '@skill-orchestrator/core';
import chalk from 'chalk';

import { getRuntime } from '../runtime';
import { parsePlatformFlag } from '../platform-args';

export async function runListCommand(input: {
  platform?: string;
  json: boolean;
  verbose: boolean;
}): Promise<void> {
  const platforms = parsePlatformFlag(input.platform);
  const home = process.env.HOME ?? process.env.USERPROFILE ?? process.cwd();

  const entries: InstalledSkillEntry[] = await listInstalled(platforms?.[0], {
    workspaceRoot: process.cwd(),
    homeDir: home,
  });

  const byPlatform = new Map<PlatformAdapterId, InstalledSkillEntry[]>();
  for (const e of entries) {
    const cur = byPlatform.get(e.platform) ?? [];
    cur.push(e);
    byPlatform.set(e.platform, cur);
  }

  if (input.json) {
    const payload: Record<string, InstalledSkillEntry[]> = {};
    for (const [k, v] of byPlatform) {
      payload[k] = v;
    }
    // eslint-disable-next-line no-console
    console.log(JSON.stringify(payload, null, 2));
    return;
  }

  if (entries.length === 0) {
    // eslint-disable-next-line no-console
    console.log(chalk.yellow('No skills installed for the selected platforms.'));
    return;
  }

  const { global: g } = getRuntime();
  for (const [platform, rows] of [...byPlatform.entries()].sort(([a], [b]) => a.localeCompare(b))) {
    // eslint-disable-next-line no-console
    console.log(chalk.bold.cyan(platform));
    for (const r of rows) {
      const ver = r.version ? chalk.gray(`@${r.version}`) : '';
      // eslint-disable-next-line no-console
      console.log(`  ${chalk.green(r.name)}${ver}  ${chalk.dim(r.path)}`);

      if (input.verbose) {
        try {
          const raw = await fs.readFile(path.join(r.path, 'skill.json'), 'utf8');
          const manifest = parseSkillManifestJson(JSON.parse(raw) as unknown);
          const prof = resolvedSkillFromManifest(manifest);
          const triggers = manifest.triggers?.length
            ? JSON.stringify(manifest.triggers, null, 2)
            : '(none)';
          if (!g.quiet) {
            // eslint-disable-next-line no-console
            console.log(chalk.dim(`    triggers: ${triggers}`));
            // eslint-disable-next-line no-console
            console.log(
              chalk.dim(
                `    chain profile: caps=[${prof.capabilities.join(', ')}] ${prof.consumes.join(',')} → ${prof.produces.join(',')}`,
              ),
            );
          }
        } catch {
          // eslint-disable-next-line no-console
          console.log(chalk.dim('    (could not read skill.json)'));
        }
      }
    }
  }
}
