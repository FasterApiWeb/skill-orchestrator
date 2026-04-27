import type { RemoteSkillEntry } from '../../models/remote-registry';
import type { DiscoveryHttpFetch, DiscoveryQuery, DiscoverySource } from './types';

/** In-memory source used for offline tests and local registry projections. */
export class LocalDiscoverySource implements DiscoverySource {
  readonly id = 'local';

  constructor(private readonly entries: RemoteSkillEntry[]) {}

  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  async search(query: DiscoveryQuery, _httpFetch: DiscoveryHttpFetch): Promise<RemoteSkillEntry[]> {
    const q = query.text.toLowerCase();
    return this.entries
      .filter((e) => e.name.includes(q) || e.description.toLowerCase().includes(q))
      .slice(0, query.limit);
  }
}
