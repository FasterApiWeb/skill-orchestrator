import fetch from 'node-fetch';

import type { RemoteSkillEntry } from '../../models/remote-registry';
import type { DiscoveryHttpFetch, DiscoveryQuery, DiscoverySource } from './types';

interface PypiResult {
  name: string;
  summary: string;
  version: string;
}

interface PypiSearchResponse {
  results: PypiResult[];
}

/** Searches PyPI for distributions that advertise skill-orchestrator integration. */
export class PyPiDiscoverySource implements DiscoverySource {
  readonly id = 'pypi';

  async search(query: DiscoveryQuery, fetchImpl: DiscoveryHttpFetch = fetch as DiscoveryHttpFetch): Promise<RemoteSkillEntry[]> {
    const url = `https://pypi.org/search/?q=${encodeURIComponent(`${query.text} skill`)}&format=json`;
    const res = await fetchImpl(url, { headers: { Accept: 'application/json' } });
    if (!res.ok) return [];
    const body = (await res.json()) as PypiSearchResponse;
    return (body.results ?? []).slice(0, query.limit).map((r) => ({
      name: r.name.replace(/[^a-z0-9-]/gi, '-').toLowerCase(),
      latestVersion: r.version,
      description: r.summary || r.name,
      category: 'data',
      author: 'pypi',
      downloadCount: 0,
      rating: null,
      ratingCount: 0,
      publishedAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      tags: ['pypi'],
      deprecated: false,
      packageChecksum: 'unverified',
      downloadUrl: `https://pypi.org/pypi/${r.name}/${r.version}/json`,
      homepage: `https://pypi.org/project/${r.name}/`,
    }));
  }
}
