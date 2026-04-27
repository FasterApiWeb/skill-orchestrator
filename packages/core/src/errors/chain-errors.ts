import { SkillError } from './skill-error';

export class ChainError extends SkillError {
  readonly code = 'CHAIN_FAILED';

  constructor(message: string, details?: Record<string, unknown>) {
    super(message, { recoverable: true, i18nKey: 'errors.chain.failed', details });
  }
}

export class CyclicDependencyError extends SkillError {
  readonly code = 'CYCLIC_DEPENDENCY';

  constructor(message: string, details?: Record<string, unknown>) {
    super(message, { recoverable: false, i18nKey: 'errors.chain.cycle', details });
  }
}

export class SkillNotFoundError extends SkillError {
  readonly code = 'SKILL_NOT_FOUND';

  constructor(message: string, details?: Record<string, unknown>) {
    super(message, { recoverable: true, i18nKey: 'errors.chain.not_found', details });
  }
}

export class ExecutionTimeoutError extends SkillError {
  readonly code = 'EXECUTION_TIMEOUT';

  constructor(message: string, details?: Record<string, unknown>) {
    super(message, { recoverable: true, i18nKey: 'errors.chain.timeout', details });
  }
}
