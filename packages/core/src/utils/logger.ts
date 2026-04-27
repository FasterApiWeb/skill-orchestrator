import pino from 'pino';

export type LogFields = Record<string, unknown>;

/** Creates a root pino logger. Callers should use child loggers with bounded context. */
export function createLogger(opts?: { level?: string; name?: string }): pino.Logger {
  return pino({
    name: opts?.name ?? 'skill-orchestrator',
    level: opts?.level ?? 'info',
    base: { pid: process.pid },
  });
}
