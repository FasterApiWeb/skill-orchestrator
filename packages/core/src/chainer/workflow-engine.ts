import { ExecutionTimeoutError } from '../errors';

export interface SequentialWorkflowStep<T = unknown> {
  id: string;
  run: (input: T) => Promise<T>;
}

/**
 * Executes ordered workflow steps sequentially, enforcing an optional wall-clock budget.
 */
export class WorkflowEngine {
  async runChain<T>(
    steps: SequentialWorkflowStep<T>[],
    initial: T,
    timeoutMs?: number,
  ): Promise<T> {
    let value = initial;
    const deadline = timeoutMs ? Date.now() + timeoutMs : null;
    // eslint-disable-next-line no-restricted-syntax
    for (const step of steps) {
      if (deadline && Date.now() > deadline) {
        throw new ExecutionTimeoutError(`Workflow exceeded ${timeoutMs}ms`, { step: step.id });
      }
      value = await step.run(value);
      if (deadline && Date.now() > deadline) {
        throw new ExecutionTimeoutError(`Workflow exceeded ${timeoutMs}ms`, { step: step.id });
      }
    }
    return value;
  }
}
