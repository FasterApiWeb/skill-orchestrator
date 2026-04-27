import { z } from 'zod';

import type { DiscoverySqliteStore } from './discovery-store';

/**
 * Normalized skill record produced by GitHub, npm, or cache sources before ranking.
 */
export interface SkillSearchResult {
  name: string;
  description: string;
  /** Provenance label, e.g. `github`, `npm`, `cache`. */
  source: string;
  url: string;
  /** Popularity proxy: GitHub stars or npm-derived score scaled to a comparable range. */
  stars: number;
  /** ISO-8601 timestamp of last meaningful update. */
  updatedAt: string;
  /** Suggested install command for operators. */
  installCmd: string;
  /** Declared platform or runtime hints (from SKILL.md frontmatter, package.json, etc.). */
  compatibility: string[];
  author: string;
  license: string;
}

/**
 * {@link SkillSearchResult} augmented with ranker output from {@link discoverSkills}.
 */
export interface RankedSkillResult extends SkillSearchResult {
  /** Total score 0–100 from the discovery ranker. */
  score: number;
  /** 1-based dense rank after sorting. */
  rank: number;
}

/**
 * Options for {@link searchGitHub} (code search + SKILL.md hydration).
 */
export interface SearchOptions {
  /** GitHub personal access token (higher rate limits). */
  token?: string;
  /** Max code-search pages (default 3, max 10). */
  maxPages?: number;
  /** Results per page (default 30, max 100). */
  perPage?: number;
  /** Injected HTTP client (tests / custom stacks). */
  fetchImpl?: HttpFetch;
  /** GitHub API base URL (default `https://api.github.com`; use for GHES). */
  githubApiBase?: string;
  /** Max retries after 429 / 403 rate limit or 5xx (default 5). */
  maxRetries?: number;
  /** Initial backoff in ms for exponential retry (default 1000). */
  initialBackoffMs?: number;
}

/**
 * Options for {@link discoverSkills}: extends {@link SearchOptions} with cache and offline behavior.
 */
export interface DiscoveryOptions extends SearchOptions {
  /** Max results to return (clamped 5–10, default 10). */
  limit?: number;
  /** Skip read/write of the 24h ranked SQLite cache. */
  skipCache?: boolean;
  /** SQLite path (registry DB or dedicated file). Use `:memory:` for tests. */
  cacheDbPath?: string;
  /** Pre-built store (tests); when set, `cacheDbPath` open/close is caller-owned if omitted. */
  store?: DiscoverySqliteStore;
  /** When true, only {@link searchCache} runs; GitHub/npm are skipped. */
  offline?: boolean;
}

/**
 * Minimal fetch surface compatible with `node-fetch` for tests and dependency injection.
 */
export type HttpFetch = (
  url: string,
  init?: {
    headers?: Record<string, string>;
    signal?: AbortSignal;
  },
) => Promise<{
  ok: boolean;
  status: number;
  statusText: string;
  headers: { get(name: string): string | null };
  json(): Promise<unknown>;
  text(): Promise<string>;
}>;

export const skillSearchResultSchema = z
  .object({
    name: z.string().min(1),
    description: z.string(),
    source: z.string().min(1),
    url: z.union([z.string().url(), z.string().min(1)]),
    stars: z.number().int().nonnegative(),
    updatedAt: z.string().min(1),
    installCmd: z.string(),
    compatibility: z.array(z.string()),
    author: z.string(),
    license: z.string(),
  })
  .strict();

export const rankedSkillResultSchema = skillSearchResultSchema.extend({
  score: z.number().min(0).max(100),
  rank: z.number().int().positive(),
});

export const searchOptionsSchema = z
  .object({
    token: z.string().optional(),
    maxPages: z.number().int().min(1).max(10).optional(),
    perPage: z.number().int().min(1).max(100).optional(),
    githubApiBase: z.string().url().optional(),
    maxRetries: z.number().int().min(0).max(10).optional(),
    initialBackoffMs: z.number().int().min(100).max(60_000).optional(),
  })
  .strict();

export const discoveryOptionsSchema = searchOptionsSchema
  .extend({
    limit: z.number().int().min(5).max(10).optional(),
    skipCache: z.boolean().optional(),
    cacheDbPath: z.string().min(1).optional(),
    offline: z.boolean().optional(),
  })
  .strict();

/** Validates arbitrary JSON as a {@link SkillSearchResult}. */
export function parseSkillSearchResult(input: unknown): SkillSearchResult {
  return skillSearchResultSchema.parse(input);
}

/** Validates arbitrary JSON as a {@link RankedSkillResult}. */
export function parseRankedSkillResult(input: unknown): RankedSkillResult {
  return rankedSkillResultSchema.parse(input);
}

/**
 * Leniently parses JSON-serializable discovery options (ignores `fetchImpl`, `store`, etc.).
 * Unknown or invalid input yields `{}`.
 */
export function parseDiscoveryOptions(input: unknown): Partial<DiscoveryOptions> {
  const r = discoveryOptionsSchema.partial().safeParse(input);
  return r.success ? r.data : {};
}
