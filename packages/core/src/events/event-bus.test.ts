import { EventBus } from './event-bus';

describe('EventBus', () => {
  it('delivers events to subscribers', () => {
    const bus = new EventBus();
    const seen: string[] = [];
    bus.subscribe('skill.installed', (e) => seen.push(e.type));
    bus.publish({
      type: 'skill.installed',
      timestamp: new Date().toISOString(),
      data: { name: 'x' },
    });
    expect(seen).toEqual(['skill.installed']);
  });

  it('unsubscribes', () => {
    const bus = new EventBus();
    const sub = bus.subscribe('skill.failed', () => {
      throw new Error('nope');
    });
    sub.unsubscribe();
    expect(() =>
      bus.publish({ type: 'skill.failed', timestamp: new Date().toISOString(), data: {} }),
    ).not.toThrow();
  });
});
