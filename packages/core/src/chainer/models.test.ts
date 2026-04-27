import { parseTaskIntent, parseWorkflow, parseWorkflowContext, taskIntentSchema } from './models';

describe('chainer models', () => {
  it('parseTaskIntent validates shape', () => {
    const raw = {
      taskType: 'coding',
      requiredCapabilities: ['pdf-read'],
      suggestedSkills: ['pdf-reader'],
      confidence: 0.75,
    };
    expect(parseTaskIntent(raw)).toEqual(raw);
  });

  it('taskIntentSchema rejects out-of-range confidence', () => {
    expect(() =>
      taskIntentSchema.parse({
        taskType: 'coding',
        requiredCapabilities: [],
        suggestedSkills: [],
        confidence: 2,
      }),
    ).toThrow();
  });

  it('parseWorkflowContext', () => {
    const ctx = parseWorkflowContext({ userMessage: 'hi', stepOutputs: { a: 1 } });
    expect(ctx.userMessage).toBe('hi');
    expect(ctx.stepOutputs.a).toBe(1);
  });

  it('parseWorkflow accepts minimal serialized workflow', () => {
    const w = parseWorkflow({
      id: 'w1',
      intent: {
        taskType: 'ops',
        requiredCapabilities: [],
        suggestedSkills: [],
        confidence: 0.2,
      },
      steps: [],
      gaps: [],
      estimatedTimeMinutes: 1,
    });
    expect(w.id).toBe('w1');
  });
});
