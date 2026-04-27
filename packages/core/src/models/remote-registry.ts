/**
 * @module remote-registry
 * Schema for the remote registry index and its local cache.
 * Cache location: ~/.skill-orchestrator/cache/
 */

// ─── TypeScript Interfaces ────────────────────────────────────────────────────

/** A single skill entry in the remote index */
export interface RemoteSkillEntry {
  /** Package name */
  name: string;
  /** Latest published version */
  latestVersion: string;
  /** One-line description */
  description: string;
  /** Skill category */
  category: string;
  /** Author display name */
  author: string;
  /**
   * Download count (all-time).
   * Used for default sort ("popular") in registry search.
   */
  downloadCount: number;
  /**
   * Average star rating 0–5.
   * null when fewer than 5 ratings exist.
   */
  rating: number | null;
  /** Number of ratings received */
  ratingCount: number;
  /** ISO-8601 date of first publish */
  publishedAt: string;
  /** ISO-8601 date of last update */
  updatedAt: string;
  /** Registry-assigned tags */
  tags: string[];
  /** Whether the skill is marked deprecated */
  deprecated: boolean;
  /** SHA-256 of the .skill package for integrity verification */
  packageChecksum: string;
  /** Download URL for the .skill package */
  downloadUrl: string;
  /** URL to skill homepage or docs */
  homepage: string | null;
}

/**
 * Page of search results returned from the remote registry API.
 * This is also the shape cached to disk.
 */
export interface RemoteSearchResult {
  /** Normalized query string used for the search */
  query: string;
  /** Matched skill entries for this page */
  items: RemoteSkillEntry[];
  /** Total number of matches across all pages */
  totalCount: number;
  /** Current page number (1-based) */
  page: number;
  /** Number of items per page */
  pageSize: number;
  /** ISO-8601 timestamp when the registry generated this response */
  generatedAt: string;
  /** Registry server URL that produced this result */
  registryUrl: string;
}

/**
 * Full cached skill metadata (richer than search result entry).
 * Fetched on demand and cached separately with a 7-day TTL.
 */
export interface CachedSkillMetadata {
  /** The full remote entry */
  skill: RemoteSkillEntry;
  /** All published version strings, newest first */
  versions: string[];
  /** Full manifest JSON for the latest version */
  manifest: Record<string, unknown>;
  /** Changelog entries keyed by version */
  changelog: Record<string, string>;
  /** README markdown content */
  readme: string | null;
  /** Screenshot or logo URLs */
  media: string[];
  /** ISO-8601 when this metadata was fetched and cached */
  cachedAt: string;
  /** ISO-8601 expiry (cachedAt + 7 days) */
  expiresAt: string;
}

/**
 * Cache envelope stored on disk.
 * Generic wrapper so TTL/provenance fields are always consistent.
 */
export interface CacheEnvelope<T> {
  /** Cache format version for future compatibility checks */
  cacheVersion: 1;
  /** Type tag for the payload ("search" | "metadata") */
  type: "search" | "metadata";
  /** The cached payload */
  data: T;
  /** ISO-8601 timestamp written at cache time */
  cachedAt: string;
  /** ISO-8601 expiry timestamp */
  expiresAt: string;
  /** ETag from the registry HTTP response (for conditional revalidation) */
  etag: string | null;
}

// ─── TTL Strategy ─────────────────────────────────────────────────────────────

/**
 * TTL constants (milliseconds).
 *
 * SEARCH_RESULTS:   24 hours
 *   Rationale: Search indices update frequently as new skills are published.
 *   Stale search results cause "not found" confusion for newly-published skills.
 *
 * SKILL_METADATA:   7 days
 *   Rationale: Metadata (README, changelog, versions) changes only on publish.
 *   7-day TTL dramatically reduces API traffic for popular skills.
 *
 * REGISTRY_INDEX:   1 hour
 *   Rationale: The top-level index listing all package names is used for
 *   auto-complete. 1h balances freshness with CDN cache hit rates.
 *
 * REVALIDATION:     Stale-While-Revalidate pattern — serve cached data
 *   immediately, then refresh in the background. Stale grace period = 10% of TTL.
 */
export const CACHE_TTL_MS = {
  SEARCH_RESULTS: 24 * 60 * 60 * 1000,          //  24 hours
  SKILL_METADATA: 7 * 24 * 60 * 60 * 1000,      //   7 days
  REGISTRY_INDEX: 60 * 60 * 1000,               //   1 hour
  STALE_GRACE_RATIO: 0.1,                        // 10% extra before hard evict
} as const;

/**
 * Cache file layout under ~/.skill-orchestrator/cache/:
 *
 *   cache/
 *   ├── search/
 *   │   └── {sha256(query)}.json          -- CacheEnvelope<RemoteSearchResult>
 *   ├── metadata/
 *   │   └── {skill-name}.json             -- CacheEnvelope<CachedSkillMetadata>
 *   └── index.json                        -- CacheEnvelope<string[]> (all names)
 *
 * Eviction: on cache read, if now > expiresAt, the entry is considered stale.
 *   - If now < expiresAt * (1 + STALE_GRACE_RATIO): serve stale, revalidate async.
 *   - If now >= expiresAt * (1 + STALE_GRACE_RATIO): hard miss, fetch fresh.
 *
 * ETag revalidation: if etag is present, send "If-None-Match: {etag}" header.
 *   HTTP 304 → reset expiresAt, keep payload. HTTP 200 → overwrite cache.
 */

/**
 * Offline fallback behavior:
 *
 * Network unavailable detection: fetch with AbortController (timeout 5s).
 * On timeout or DNS failure, set offlineMode = true for the session.
 *
 * Fallback priority:
 *   1. Serve expired cache (if present) — warn user with "⚠ Offline — showing cached results".
 *   2. If no cache exists: return OFFLINE_FALLBACK_RESULT below.
 *   3. Local installed skills always searchable via local registry (no network needed).
 *
 * Offline mode is cleared on next successful network fetch.
 */
export const OFFLINE_FALLBACK_RESULT: RemoteSearchResult = {
  query: "",
  items: [],
  totalCount: 0,
  page: 1,
  pageSize: 0,
  generatedAt: new Date(0).toISOString(),
  registryUrl: "offline",
};
