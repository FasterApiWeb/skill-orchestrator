import { TokenTracker } from './token-tracker';

describe('TokenTracker', () => {
  it('accumulates savings', () => {
    const t = new TokenTracker();
    t.recordSessionBaseline(1000);
    t.recordSaved(50);
    t.recordSaved(25);
    expect(t.totalSaved()).toBe(75);
    expect(t.sessionBaseline()).toBe(1000);
  });
});
