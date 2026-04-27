import { SkillError } from './skill-error';

export class MigrationError extends SkillError {
  readonly code = 'MIGRATION_FAILED';

  constructor(message: string, details?: Record<string, unknown>) {
    super(message, { recoverable: false, i18nKey: 'errors.db.migration', details });
  }
}
