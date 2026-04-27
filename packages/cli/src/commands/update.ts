import { SkillRegistry } from '@skill-orchestrator/core';
import chalk from 'chalk';
import ora from 'ora';
import path from 'path';
import { execFile } from 'child_process';
import { promisify } from 'util';

import { readCliPackageVersion } from '../cli-version';
import { getRuntime } from '../runtime';

const execFileAsync = promisify(execFile);

async function fetchJson(url: string, timeoutMs: number): Promise<Record<string, unknown>> {
  const ac = new AbortController();
  const t = setTimeout(() => ac.abort(), timeoutMs);
  try {
    const res = await fetch(url, { signal: ac.signal });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return (await res.json()) as Record<string, unknown>;
  } finally {
    clearTimeout(t);
  }
}

export async function runUpdateCommand(input: { check: boolean }): Promise<void> {
  const { config, global: g } = getRuntime();
  const timeoutMs = config.registry.timeoutMs ?? 10_000;
  const spinner = ora({
    text: 'Checking for updates…',
    isSilent: g.quiet,
    color: g.color ? 'cyan' : undefined,
  }).start();

  try {
    const localVersion = await readCliPackageVersion();
    let latestCli = localVersion;
    try {
      const j = await fetchJson('https://registry.npmjs.org/skill-orchestrator/latest', timeoutMs);
      latestCli = String(j.version ?? localVersion);
    } catch {
      spinner.warn('Could not reach npm for CLI version check');
    }

    if (latestCli !== localVersion) {
      spinner.info(`CLI: ${localVersion} → latest npm: ${latestCli}`);
      if (!input.check) {
        try {
          await execFileAsync('npm', ['install', '-g', `skill-orchestrator@${latestCli}`], {
            maxBuffer: 20 * 1024 * 1024,
          });
          spinner.succeed(`Updated CLI to ${latestCli}`);
        } catch (e) {
          spinner.warn(
            `npm global install failed: ${e instanceof Error ? e.message : String(e)}. Run manually: npm i -g skill-orchestrator@${latestCli}`,
          );
        }
      }
    } else {
      spinner.info(`CLI ${localVersion} is up to date on npm (or registry unreachable).`);
    }

    const dbPath = path.join(config.storage.dataDir, 'registry.db');
    const registry = new SkillRegistry({ dbPath });
    try {
      const rows = registry.listInstalled();
      for (const row of rows) {
        const enc = encodeURIComponent(row.name);
        try {
          const meta = await fetchJson(`https://registry.npmjs.org/${enc}/latest`, timeoutMs);
          const remoteVer = String(meta.version ?? '');
          if (remoteVer && remoteVer !== row.version) {
            // eslint-disable-next-line no-console
            console.log(chalk.yellow(`${row.name}: ${row.version} → ${remoteVer} (npm)`));
            if (!input.check) {
              try {
                await execFileAsync('npm', ['install', '-g', `${row.name}@${remoteVer}`], {
                  maxBuffer: 20 * 1024 * 1024,
                });
                // eslint-disable-next-line no-console
                console.log(chalk.green(`Updated npm package ${row.name}`));
              } catch {
                // eslint-disable-next-line no-console
                console.log(
                  chalk.dim(`Could not npm update ${row.name}; reinstall with skill-orchestrator install`),
                );
              }
            }
          }
        } catch {
          /* not an npm package or offline */
        }
      }
    } finally {
      registry.close();
    }

    if (input.check) {
      spinner.succeed('Check complete (--check: no installs attempted)');
    } else {
      spinner.succeed('Update pass complete');
    }
  } catch (e) {
    spinner.fail('Update failed');
    throw e;
  }
}
