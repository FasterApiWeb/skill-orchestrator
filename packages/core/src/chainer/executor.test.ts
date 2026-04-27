import { executeWorkflow } from './executor';
import { resolveWorkflow } from './resolver';
import { classifyIntent } from './intent-classifier';
import type { SkillDiscovery } from '../discovery/skill-discovery';
import type { TaskIntent, WorkflowContext } from './models';
import { remoteSkill, testManifest } from './__tests__/fixtures';

async function collect<T>(gen: AsyncGenerator<T>): Promise<T[]> {
  const out: T[] = [];
  // eslint-disable-next-line no-restricted-syntax
  for await (const x of gen) out.push(x);
  return out;
}

describe('executeWorkflow', () => {
  const discovery: Pick<SkillDiscovery, 'search'> = {
    search: jest.fn().mockResolvedValue({
      query: '',
      items: [remoteSkill('remote-fill')],
      totalCount: 1,
      page: 1,
      pageSize: 5,
      generatedAt: new Date().toISOString(),
      registryUrl: 'https://r',
    }),
  };

  it('dry-run yields planned steps without calling runStep', async () => {
    const intent = classifyIntent('read pdf');
    const wf = await resolveWorkflow(intent, [testManifest('pdf-local', { tags: ['pdf'] })], {
      discovery,
    });
    const runStep = jest.fn().mockResolvedValue({ ok: true });
    const events = await collect(
      executeWorkflow({
        workflow: wf,
        dryRun: true,
        userMessage: 'hello',
        callbacks: { runStep },
      }),
    );
    expect(runStep).not.toHaveBeenCalled();
    expect(events.some((e) => e.type === 'workflow.complete')).toBe(true);
    expect(events.filter((e) => e.type === 'step.complete').length).toBe(wf.steps.length);
    const complete = events.find((e) => e.type === 'workflow.complete')!;
    expect(complete.type).toBe('workflow.complete');
    if (complete.type === 'workflow.complete') {
      expect(complete.success).toBe(true);
      expect(complete.context.userMessage).toBe('hello');
    }
  });

  it('runs steps sequentially and passes context', async () => {
    const intent: TaskIntent = {
      taskType: 'coding',
      requiredCapabilities: ['caveman'],
      suggestedSkills: [],
      confidence: 0.8,
    };
    const wf = await resolveWorkflow(intent, [testManifest('caveman', { tags: ['caveman'] })], {
      discovery,
    });
    const runStep = jest.fn().mockImplementation(async (_step, ctx: WorkflowContext) => ({
      echo: ctx.userMessage,
    }));
    const events = await collect(
      executeWorkflow({
        workflow: wf,
        dryRun: false,
        userMessage: 'ctx-test',
        callbacks: { runStep },
      }),
    );
    expect(runStep).toHaveBeenCalled();
    const lastComplete = [...events].reverse().find((e) => e.type === 'step.complete');
    expect(lastComplete?.type).toBe('step.complete');
    if (lastComplete?.type === 'step.complete') {
      expect(lastComplete.output).toEqual({ echo: 'ctx-test' });
    }
  });

  it('emits step.error and sets success false on run failure', async () => {
    const intent: TaskIntent = {
      taskType: 'coding',
      requiredCapabilities: ['caveman'],
      suggestedSkills: [],
      confidence: 0.8,
    };
    const wf = await resolveWorkflow(intent, [testManifest('caveman', { tags: ['caveman'] })], {
      discovery,
    });
    const runStep = jest.fn().mockRejectedValue(new Error('boom'));
    const events = await collect(
      executeWorkflow({
        workflow: wf,
        dryRun: false,
        userMessage: 'x',
        callbacks: { runStep },
      }),
    );
    expect(events.some((e) => e.type === 'step.error')).toBe(true);
    const done = events.find((e) => e.type === 'workflow.complete');
    expect(done?.type).toBe('workflow.complete');
    if (done?.type === 'workflow.complete') expect(done.success).toBe(false);
  });

  it('resolves gap: install + runStep with resolved skill', async () => {
    const intent: TaskIntent = {
      taskType: 'document',
      requiredCapabilities: ['only-gap-cap'],
      suggestedSkills: [],
      confidence: 0.5,
    };
    const wf = await resolveWorkflow(intent, [], { discovery });
    expect(wf.steps[0].skill).toBeNull();
    const installSkill = jest.fn().mockResolvedValue(undefined);
    const resolveGap = jest.fn().mockResolvedValue(remoteSkill('picked'));
    const runStep = jest.fn().mockResolvedValue({ installed: true });
    const events = await collect(
      executeWorkflow({
        workflow: wf,
        dryRun: false,
        userMessage: 'gap',
        callbacks: { resolveGap, installSkill, runStep },
      }),
    );
    expect(events.some((e) => e.type === 'gap.found')).toBe(true);
    expect(events.some((e) => e.type === 'gap.resolved')).toBe(true);
    expect(installSkill).toHaveBeenCalled();
    expect(runStep).toHaveBeenCalled();
  });

  it('emits step.error when gap not resolved', async () => {
    const intent: TaskIntent = {
      taskType: 'document',
      requiredCapabilities: ['unresolved-gap-cap'],
      suggestedSkills: [],
      confidence: 0.3,
    };
    const wf = await resolveWorkflow(intent, [], { discovery });
    const events = await collect(
      executeWorkflow({
        workflow: wf,
        dryRun: false,
        userMessage: 'z',
        callbacks: { resolveGap: async () => null },
      }),
    );
    expect(events.some((e) => e.type === 'step.error')).toBe(true);
    const done = events.find((e) => e.type === 'workflow.complete');
    if (done?.type === 'workflow.complete') expect(done.success).toBe(false);
  });

  it('dry-run emits gap.found without resolveGap', async () => {
    const intent: TaskIntent = {
      taskType: 'document',
      requiredCapabilities: ['missing-cap'],
      suggestedSkills: [],
      confidence: 0.4,
    };
    const wf = await resolveWorkflow(intent, [], { discovery });
    const resolveGap = jest.fn();
    const events = await collect(
      executeWorkflow({
        workflow: wf,
        dryRun: true,
        userMessage: 'y',
        callbacks: { resolveGap },
      }),
    );
    expect(resolveGap).not.toHaveBeenCalled();
    expect(events.filter((e) => e.type === 'gap.resolved').every((e) => e.selected === null)).toBe(
      true,
    );
  });
});
