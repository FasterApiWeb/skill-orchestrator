import fetch from 'node-fetch';
import type { Logger } from 'pino';

import type { RemoteSkillEntry, RemoteSearchResult } from '../models/remote-registry';
import type { DiscoveryHttpFetch, DiscoverySource } from './sources/types';

export interface SkillDiscoveryOptions {
  sources: DiscoverySource[];
  registryUrl: string;
  log?: Logger;
}

/**
 * Aggregates remote discovery sources, ranks candidates, and shapes registry responses.
 */
export class SkillDiscovery {
  constructor(private readonly opts: SkillDiscoveryOptions) {}

  async search(query: string, limit = 10): Promise<RemoteSearchResult> {
    const capped = Math.min(Math.max(limit, 1), 10);
    const perSource = Math.max(3, Math.ceil(capped / this.opts.sources.length));
    const batches = await Promise.all(
      this.opts.sources.map((s) =>
        s
          .search({ text: query, limit: perSource }, fetch as DiscoveryHttpFetch)
          .catch((err: unknown) => {
            this.opts.log?.warn({ err, source: s.id }, 'discovery.source.failed');
            return [] as RemoteSkillEntry[];
          }),
      ),
    );
    const merged = batches.flat();
    const deduped = [...new Map(merged.map((e) => [e.name, e])).values()];
    const ranked = this.rank(deduped, query).slice(0, capped);
    const now = new Date().toISOString();
    return {
      query,
      items: ranked,
      totalCount: ranked.length,
      page: 1,
      pageSize: capped,
      generatedAt: now,
      registryUrl: this.opts.registryUrl,
    };
  }

  rank(items: RemoteSkillEntry[], query: string): RemoteSkillEntry[] {
    const q = query.toLowerCase();
    const score = (e: RemoteSkillEntry): number => {
      let s = 0;
      if (e.name.toLowerCase().includes(q)) s += 50;
      if (e.description.toLowerCase().includes(q)) s += 20;
      s += Math.min(30, Math.log10(e.downloadCount + 10) * 10);
      if (e.rating !== null) s += e.rating * 5;
      if (e.deprecated) s -= 100;
      return s;
    };
    return [...items].sort((a, b) => score(b) - score(a));
  }
}
