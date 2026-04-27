import { confirm, select } from '@inquirer/prompts';
import chalk from 'chalk';
import ora from 'ora';
import path from 'path';

import type { RemoteSkillEntry, SkillGap, SkillManifest, Workflow } from '@skill-orchestrator/core';
import {
  classifyIntent,
  executeWorkflow,
  listInstalled,
  parseSkillManifestJson,
  resolveWorkflow,
} from '@skill-orchestrator/core';
import fs from 'fs/promises';

import { createResolverDiscovery, remoteSkillEntryToRanked } from '../discovery-deps';
import { getRuntime, logVerbose } from '../runtime';
import { parsePlatformFlag } from '../platform-args';
import { materializeSkillPackage } from '../materialize';
import { installFromPackageRoot } from '../install-flow';
import { isUserCancelled } from '../user-cancel';

async function loadInstalledManifests(
  platforms: ReturnType<typeof parsePlatformFlag>,
): Promise<SkillManifest[]> {
  const home = process.env.HOME ?? process.env.USERPROFILE ?? process.cwd();
  const entries =
    platforms?.length === 1
      ? await listInstalled(platforms[0], { workspaceRoot: process.cwd(), homeDir: home })
      : await listInstalled(undefined, { workspaceRoot: process.cwd(), homeDir: home });

  const byName = new Map<string, SkillManifest>();
  for (const e of entries) {
    try {
      const raw = await fs.readFile(path.join(e.path, 'skill.json'), 'utf8');
      const m = parseSkillManifestJson(JSON.parse(raw) as unknown);
      byName.set(m.name, m);
    } catch {
      /* skip */
    }
  }
  return [...byName.values()];
}

function printWorkflow(workflow: Workflow, c: typeof chalk): void {
  // eslint-disable-next-line no-console
  console.log(
    c.bold(`Workflow ${workflow.id.slice(0, 8)}…  ~${workflow.estimatedTimeMinutes} min (estimate)`),
  );
  // eslint-disable-next-line no-console
  console.log(
    c.dim(
      `Intent: ${workflow.intent.taskType} (confidence ${workflow.intent.confidence.toFixed(2)})  required: ${workflow.intent.requiredCapabilities.join(', ') || '—'}`,
    ),
  );
  const ordered = [...workflow.steps].sort((a, b) => a.order - b.order);
  ordered.forEach((step, i) => {
    const skill = step.skill ? c.green(step.skill.name) : c.yellow('(missing)');
    // eslint-disable-next-line no-console
    console.log(`  ${i + 1}. [${step.capability}] → ${skill}`);
    if (!step.skill && step.candidates.length > 0) {
      // eslint-disable-next-line no-console
      console.log(c.dim(`      candidates: ${step.candidates.map((x) => x.name).join(', ')}`));
    }
  });
  if (workflow.gaps.length > 0) {
    // eslint-disable-next-line no-console
    console.log(c.yellow(`Missing capabilities: ${workflow.gaps.map((g) => g.capability).join(', ')}`));
  }
}

async function installRemoteCandidate(entry: RemoteSkillEntry): Promise<void> {
  const home = process.env.HOME ?? process.env.USERPROFILE ?? process.cwd();
  const ranked = remoteSkillEntryToRanked(entry);
  const { packageRoot, cleanup } = await materializeSkillPackage(ranked);
  try {
    await installFromPackageRoot({
      packageRoot,
      workspaceRoot: process.cwd(),
      homeDir: home,
    });
  } finally {
    await cleanup().catch(() => {});
  }
}

async function promptResolveGap(gap: SkillGap, autoInstall: boolean): Promise<RemoteSkillEntry | null> {
  if (gap.candidates.length === 0) return null;
  if (autoInstall) return gap.candidates[0];
  if (!process.stdin.isTTY) return null;

  const choices = [
    { name: 'Skip (leave gap)', value: null as RemoteSkillEntry | null },
    ...gap.candidates.map((c) => ({ name: `${c.name} — ${c.description}`, value: c })),
  ];

  try {
    const picked = await select({
      message: `Install a skill for capability "${gap.capability}"?`,
      choices,
    });
    return picked;
  } catch (e) {
    if (isUserCancelled(e)) throw e;
    throw e;
  }
}

async function offerAndInstallGaps(
  workflow: Workflow,
  autoInstall: boolean,
): Promise<void> {
  const { global: g } = getRuntime();
  if (workflow.gaps.length === 0) return;

  if (autoInstall) {
    const spinner = ora({
      text: 'Auto-installing missing skills…',
      isSilent: g.quiet,
      color: g.color ? 'cyan' : undefined,
    }).start();
    try {
      for (const gap of workflow.gaps) {
        const pick = gap.candidates[0];
        if (pick) await installRemoteCandidate(pick);
      }
      spinner.succeed('Auto-install pass complete');
    } catch (e) {
      spinner.fail('Auto-install failed');
      throw e;
    }
    return;
  }

  if (!process.stdin.isTTY) {
    // eslint-disable-next-line no-console
    console.log(chalk.dim('Non-interactive: skipping gap installs (use --auto-install).'));
    return;
  }

  const ok = await confirm({
    message: 'Download and install skills for missing capabilities when possible?',
    default: true,
  });
  if (!ok) return;

  for (const gap of workflow.gaps) {
    const pick = await promptResolveGap(gap, false);
    if (pick) {
      const spinner = ora({
        text: `Installing ${pick.name}…`,
        isSilent: g.quiet,
        color: g.color ? 'cyan' : undefined,
      }).start();
      try {
        await installRemoteCandidate(pick);
        spinner.succeed(`Installed ${pick.name}`);
      } catch (e) {
        spinner.fail(`Failed to install ${pick.name}`);
        throw e;
      }
    }
  }
}

export async function runChainCommand(input: {
  taskDescription: string;
  dryRun: boolean;
  autoInstall: boolean;
  platform?: string;
}): Promise<void> {
  const { config, global: g } = getRuntime();
  const platforms = parsePlatformFlag(input.platform);
  const cacheDbPath = path.join(config.storage.dataDir, 'registry.db');
  const token = process.env.GITHUB_TOKEN;

  const intent = classifyIntent(input.taskDescription);
  logVerbose(`Classified intent: ${JSON.stringify(intent)}`);

  let manifests = await loadInstalledManifests(platforms);
  const deps = { discovery: createResolverDiscovery(cacheDbPath, token) };

  let workflow = await resolveWorkflow(intent, manifests, deps);
  printWorkflow(workflow, chalk);

  if (input.dryRun) {
    // eslint-disable-next-line no-console
    console.log(chalk.dim('Dry-run: not installing or executing steps.'));
    return;
  }

  await offerAndInstallGaps(workflow, input.autoInstall);
  manifests = await loadInstalledManifests(platforms);
  workflow = await resolveWorkflow(intent, manifests, deps);
  // eslint-disable-next-line no-console
  console.log(chalk.bold('\nPlan after install pass:'));
  printWorkflow(workflow, chalk);

  const stillGaps = workflow.steps.some((s) => !s.skill);
  if (stillGaps) {
    // eslint-disable-next-line no-console
    console.log(
      chalk.yellow('Some steps still lack a local skill. Execution is limited to planning events only.'),
    );
  }

  const spinner = ora({
    text: 'Running workflow (simulated steps in CLI)…',
    isSilent: g.quiet,
    color: g.color ? 'cyan' : undefined,
  }).start();

  try {
    for await (const ev of executeWorkflow({
      workflow,
      dryRun: stillGaps,
      userMessage: input.taskDescription,
      callbacks: {
        runStep: async () => ({
          cli: true,
          note: 'Step execution happens in the agent host, not in this CLI.',
        }),
        resolveGap: async () => null,
        installSkill: async () => {},
      },
    })) {
      logVerbose(`event: ${ev.type}`);
    }
    spinner.succeed(stillGaps ? 'Planning events complete (unresolved gaps)' : 'Workflow finished');
  } catch (e) {
    spinner.fail('Workflow error');
    throw e;
  }
}
