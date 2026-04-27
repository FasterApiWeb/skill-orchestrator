import { SkillError } from './skill-error';

export class ActivationError extends SkillError {
  readonly code = 'ACTIVATION_FAILED';

  constructor(message: string, details?: Record<string, unknown>) {
    super(message, { recoverable: true, i18nKey: 'errors.activation.failed', details });
  }
}

export class AlreadyActiveError extends SkillError {
  readonly code = 'ALREADY_ACTIVE';

  constructor(message: string, details?: Record<string, unknown>) {
    super(message, { recoverable: true, i18nKey: 'errors.activation.already_active', details });
  }
}

export class ActivationConflictError extends SkillError {
  readonly code = 'ACTIVATION_CONFLICT';

  constructor(message: string, details?: Record<string, unknown>) {
    super(message, { recoverable: true, i18nKey: 'errors.activation.conflict', details });
  }
}
