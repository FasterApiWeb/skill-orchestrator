import { ExecutionTimeoutError } from '../errors';
import { WorkflowEngine, type SequentialWorkflowStep } from './workflow-engine';

describe('WorkflowEngine', () => {
  it('runs steps sequentially', async () => {
    const engine = new WorkflowEngine();
    const steps: SequentialWorkflowStep<number>[] = [
      { id: 'a', run: async (n: number) => n + 1 },
      { id: 'b', run: async (n: number) => n * 2 },
    ];
    await expect(engine.runChain(steps, 3)).resolves.toBe(8);
  });

  it('honors timeout', async () => {
    const engine = new WorkflowEngine();
    const steps: SequentialWorkflowStep<number>[] = [
      {
        id: 'slow',
        run: async (n: number) => new Promise<number>((r) => setTimeout(() => r(n), 50)),
      },
    ];
    await expect(engine.runChain(steps, 0, 5)).rejects.toThrow(ExecutionTimeoutError);
  });
});
