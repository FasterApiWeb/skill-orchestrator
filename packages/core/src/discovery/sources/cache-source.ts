import type { DiscoverySqliteStore } from '../discovery-store';
import type { SkillSearchResult } from '../models';

/**
 * Fast path over locally cached skill snapshots in SQLite (`discovery_skill_snapshot`).
 * Use offline or as a first pass before network sources complete.
 *
 * @param query - Needle matched against normalized name and serialized payload (LIKE).
 * @param store - Store backed by a DB that has applied migration `003_discovery_cache`.
 * @returns Resolves to snapshot rows; never throws (store SQL errors propagate).
 */
export async function searchCache(query: string, store: DiscoverySqliteStore): Promise<SkillSearchResult[]> {
  return Promise.resolve(store.searchSnapshots(query));
}
