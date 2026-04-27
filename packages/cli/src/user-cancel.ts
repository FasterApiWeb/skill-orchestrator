import { CancelPromptError, ExitPromptError } from '@inquirer/core';

export function isUserCancelled(err: unknown): boolean {
  if (err instanceof CancelPromptError || err instanceof ExitPromptError) return true;
  if (err instanceof Error && err.name === 'ExitPromptError') return true;
  const code = err && typeof err === 'object' ? (err as NodeJS.ErrnoException).code : undefined;
  return code === 'ERR_USER_CANCELLED';
}
