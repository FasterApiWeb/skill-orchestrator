import type { SkillManifest } from '../models/skill-manifest';
import type { RemoteSkillEntry } from '../models/remote-registry';
import { resolvedSkillFromManifest } from './resolver';
import type { SkillGap, Workflow, WorkflowContext, WorkflowEvent, WorkflowStep } from './models';

function manifestFromRemoteEntry(entry: RemoteSkillEntry): SkillManifest {
  return {
    name: entry.name,
    version: entry.latestVersion,
    description: entry.description,
    author: { name: entry.author },
    license: 'MIT',
    category: entry.category as SkillManifest['category'],
    tags: entry.tags,
  };
}

export interface ExecuteWorkflowCallbacks {
  /** Run a single resolved step; receives accumulated context */
  runStep?: (step: WorkflowStep, ctx: WorkflowContext) => Promise<unknown>;
  /** User/system picks a candidate to satisfy a gap */
  resolveGap?: (gap: SkillGap) => Promise<RemoteSkillEntry | null>;
  /** After selection, materialize the skill (no-op in tests) */
  installSkill?: (entry: RemoteSkillEntry) => Promise<void>;
}

export interface ExecuteWorkflowOptions {
  workflow: Workflow;
  /** When true, emit plan events only — no `runStep` / `installSkill` side effects */
  dryRun: boolean;
  userMessage: string;
  callbacks?: ExecuteWorkflowCallbacks;
}

function emptyContext(userMessage: string): WorkflowContext {
  return { userMessage, stepOutputs: {} };
}

/**
 * Runs a workflow as an async event stream. Passes each step's output into the next via `WorkflowContext`.
 */
export async function* executeWorkflow(
  options: ExecuteWorkflowOptions,
): AsyncGenerator<WorkflowEvent> {
  const { workflow, dryRun, userMessage, callbacks } = options;
  const ctx = emptyContext(userMessage);
  const runStep = callbacks?.runStep ?? (async () => undefined);
  const resolveGap = callbacks?.resolveGap ?? (async () => null);
  const installSkill = callbacks?.installSkill ?? (async () => {});

  let success = true;
  const sortedSteps = [...workflow.steps].sort((a, b) => a.order - b.order);

  try {
    for (let stepIndex = 0; stepIndex < sortedSteps.length; stepIndex += 1) {
      const step = sortedSteps[stepIndex];

      if (!step.skill) {
        const gap: SkillGap = { capability: step.capability, candidates: step.candidates };
        yield { type: 'gap.found', gap };

        const selected = dryRun ? null : await resolveGap(gap);
        yield { type: 'gap.resolved', gap, selected };

        if (!dryRun && !selected) {
          success = false;
          yield {
            type: 'step.error',
            stepIndex,
            step,
            error: `Unresolved gap for capability: ${step.capability}`,
          };
          continue;
        }

        if (!dryRun && selected) {
          await installSkill(selected);
          yield { type: 'step.start', stepIndex, step, context: { ...ctx } };
          try {
            const resolvedStep: WorkflowStep = {
              ...step,
              skill: resolvedSkillFromManifest(manifestFromRemoteEntry(selected)),
            };
            const output = await runStep(resolvedStep, ctx);
            ctx.stepOutputs[step.id] = output;
            ctx.lastOutput = output;
            yield { type: 'step.complete', stepIndex, step, output };
          } catch (e) {
            success = false;
            const msg = e instanceof Error ? e.message : String(e);
            yield { type: 'step.error', stepIndex, step, error: msg };
          }
          continue;
        }

        if (dryRun) {
          yield { type: 'step.start', stepIndex, step, context: { ...ctx } };
          const planned = { dryRun: true, planned: true, capability: step.capability };
          ctx.stepOutputs[step.id] = planned;
          ctx.lastOutput = planned;
          yield { type: 'step.complete', stepIndex, step, output: planned };
        }
        continue;
      }

      yield { type: 'step.start', stepIndex, step, context: { ...ctx } };

      if (dryRun) {
        const planned = { dryRun: true, skill: step.skill.name, capability: step.capability };
        ctx.stepOutputs[step.id] = planned;
        ctx.lastOutput = planned;
        yield { type: 'step.complete', stepIndex, step, output: planned };
        continue;
      }

      try {
        const output = await runStep(step, ctx);
        ctx.stepOutputs[step.id] = output;
        ctx.lastOutput = output;
        yield { type: 'step.complete', stepIndex, step, output };
      } catch (e) {
        success = false;
        const msg = e instanceof Error ? e.message : String(e);
        yield { type: 'step.error', stepIndex, step, error: msg };
      }
    }
  } finally {
    yield { type: 'workflow.complete', success, context: ctx };
  }
}
