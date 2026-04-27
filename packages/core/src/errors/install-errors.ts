import { SkillError } from './skill-error';

export class InstallError extends SkillError {
  readonly code = 'INSTALL_FAILED';

  constructor(message: string, details?: Record<string, unknown>) {
    super(message, { recoverable: true, i18nKey: 'errors.install.failed', details });
  }
}

export class DependencyError extends SkillError {
  readonly code = 'DEPENDENCY_ERROR';

  constructor(message: string, details?: Record<string, unknown>) {
    super(message, { recoverable: true, i18nKey: 'errors.install.dependency', details });
  }
}

export class PlatformMismatchError extends SkillError {
  readonly code = 'PLATFORM_MISMATCH';

  constructor(message: string, details?: Record<string, unknown>) {
    super(message, { recoverable: true, i18nKey: 'errors.install.platform', details });
  }
}

export class PermissionDeniedError extends SkillError {
  readonly code = 'PERMISSION_DENIED';

  constructor(message: string, details?: Record<string, unknown>) {
    super(message, { recoverable: false, i18nKey: 'errors.install.permission', details });
  }
}

export class ChecksumMismatchError extends SkillError {
  readonly code = 'CHECKSUM_MISMATCH';

  constructor(message: string, details?: Record<string, unknown>) {
    super(message, { recoverable: false, i18nKey: 'errors.install.checksum', details });
  }
}
