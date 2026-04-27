import { ValidationError } from '../errors';
import type { RemoteSearchResult } from './remote-registry';
import { remoteSearchResultSchema } from './remote-registry.zod';

export function parseRemoteSearchResult(input: unknown): RemoteSearchResult {
  const parsed = remoteSearchResultSchema.safeParse(input);
  if (!parsed.success) {
    throw new ValidationError('Invalid remote search payload', { issues: parsed.error.flatten() });
  }
  return parsed.data;
}
