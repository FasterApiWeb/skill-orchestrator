import type {
  RankedSkillResult,
  RemoteSearchResult,
  RemoteSkillEntry,
  ResolverDeps,
} from '@skill-orchestrator/core';
import { discoverSkills } from '@skill-orchestrator/core';

export function rankedToRemoteSkillEntry(r: RankedSkillResult): RemoteSkillEntry {
  return {
    name: r.name,
    latestVersion: '1.0.0',
    description: r.description,
    category: 'utility',
    author: r.author,
    downloadCount: r.stars,
    rating: null,
    ratingCount: 0,
    publishedAt: r.updatedAt,
    updatedAt: r.updatedAt,
    tags: r.compatibility ?? [],
    deprecated: false,
    packageChecksum: '',
    downloadUrl: r.url,
    homepage: r.url,
  };
}

export function remoteSkillEntryToRanked(e: RemoteSkillEntry): RankedSkillResult {
  return {
    name: e.name,
    description: e.description,
    source: 'npm',
    url: e.homepage ?? e.downloadUrl,
    stars: e.downloadCount,
    updatedAt: e.updatedAt,
    installCmd: `npm i ${e.name}`,
    compatibility: e.tags,
    author: e.author,
    license: 'MIT',
    score: 0,
    rank: 1,
  };
}

export function createResolverDiscovery(
  cacheDbPath: string,
  token?: string,
): ResolverDeps['discovery'] {
  return {
    async search(query: string, limit: number): Promise<RemoteSearchResult> {
      const capped = Math.min(10, Math.max(5, limit));
      const ranked = await discoverSkills(query, {
        cacheDbPath,
        token,
        limit: capped,
      });
      const items = ranked.map(rankedToRemoteSkillEntry);
      const now = new Date().toISOString();
      return {
        query,
        items,
        totalCount: items.length,
        page: 1,
        pageSize: items.length,
        generatedAt: now,
        registryUrl: 'skill-orchestrator:discoverSkills',
      };
    },
  };
}
