import type { RemoteSkillEntry } from '../../models/remote-registry';
import type { DiscoveryHttpFetch, DiscoveryQuery, DiscoverySource } from './types';

/**
 * Placeholder for an Anthropic-hosted skills directory.
 * Returns an empty list until a stable public index URL exists.
 */
export class AnthropicDirectorySource implements DiscoverySource {
  readonly id = 'anthropic-directory';

  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  async search(_query: DiscoveryQuery, _httpFetch: DiscoveryHttpFetch): Promise<RemoteSkillEntry[]> {
    return [];
  }
}
