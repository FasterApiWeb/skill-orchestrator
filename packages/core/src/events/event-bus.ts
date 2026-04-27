import type { Logger } from 'pino';

export type SkillOrchestratorEventType =
  | 'skill.discovered'
  | 'skill.installed'
  | 'skill.activated'
  | 'skill.failed'
  | 'skill.uninstalled'
  | 'skill.chain.started'
  | 'skill.chain.completed';

export interface SkillOrchestratorEvent<T = unknown> {
  type: SkillOrchestratorEventType;
  timestamp: string;
  data: T;
  metadata?: Record<string, string | number | boolean | null>;
}

export type EventHandler<T = unknown> = (event: SkillOrchestratorEvent<T>) => void;

export interface Subscription {
  unsubscribe: () => void;
}

/**
 * Lightweight synchronous event bus for cross-component telemetry.
 * Handlers run inline; keep them fast or offload work explicitly.
 */
export class EventBus {
  private readonly handlers = new Map<SkillOrchestratorEventType, Set<EventHandler>>();

  constructor(private readonly log?: Logger) {}

  subscribe<T = unknown>(eventType: SkillOrchestratorEventType, handler: EventHandler<T>): Subscription {
    let set = this.handlers.get(eventType);
    if (!set) {
      set = new Set();
      this.handlers.set(eventType, set);
    }
    set.add(handler as EventHandler);
    return {
      unsubscribe: () => {
        set?.delete(handler as EventHandler);
      },
    };
  }

  publish<T = unknown>(event: SkillOrchestratorEvent<T>): void {
    this.log?.debug({ event: event.type }, 'event.publish');
    const set = this.handlers.get(event.type);
    if (!set) return;
    set.forEach((h) => {
      try {
        h(event as SkillOrchestratorEvent);
      } catch (err) {
        this.log?.error({ err, type: event.type }, 'event.handler.failed');
      }
    });
  }
}
