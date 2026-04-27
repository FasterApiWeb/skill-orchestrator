import { SkillError } from './skill-error';

/** Thrown when external data fails Zod or structural validation. */
export class ValidationError extends SkillError {
  readonly code = 'VALIDATION_FAILED';

  constructor(message: string, details?: Record<string, unknown>) {
    super(message, { recoverable: true, i18nKey: 'errors.validation.failed', details });
  }
}
