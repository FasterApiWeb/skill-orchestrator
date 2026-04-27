/** Base error for all orchestrator failures. Carries a stable machine code and i18n key. */
export abstract class SkillError extends Error {
  abstract readonly code: string;

  readonly recoverable: boolean;

  readonly i18nKey: string;

  readonly details?: Record<string, unknown>;

  constructor(message: string, opts?: { recoverable?: boolean; i18nKey?: string; details?: Record<string, unknown> }) {
    super(message);
    this.name = new.target.name;
    this.recoverable = opts?.recoverable ?? false;
    this.i18nKey = opts?.i18nKey ?? 'errors.generic';
    this.details = opts?.details;
    Error.captureStackTrace?.(this, new.target);
  }
}
