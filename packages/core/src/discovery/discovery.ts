import type Database from 'better-sqlite3';

import { openDatabase, runMigrations, migrationsDirectory } from '../db/migrate';
import { DiscoverySqliteStore } from './discovery-store';
import type { DiscoveryOptions, RankedSkillResult, SkillSearchResult } from './models';
import { skillSearchResultSchema } from './models';
import { searchCache } from './sources/cache-source';
import { searchGitHub } from './sources/github-source';
import { searchNpm } from './sources/npm-source';

const THREE_MONTHS_MS = 90 * 24 * 60 * 60 * 1000;
const KNOWN_ORGS = ['anthropic', 'openai', 'vercel', 'google', 'microsoft', 'github'];

function normalizeName(name: string): string {
  return name.trim().toLowerCase().replace(/\s+/g, '-');
}

function relevanceScore(query: string, s: SkillSearchResult): number {
  const tokens = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (tokens.length === 0) return 0;
  const blob = `${s.name} ${s.description}`.toLowerCase();
  let hit = 0;
  for (const t of tokens) {
    if (blob.includes(t)) hit += 1;
  }
  return Math.min(40, (hit / tokens.length) * 40);
}

function popularityScore(s: SkillSearchResult): number {
  return Math.min(20, (Math.log10(s.stars + 10) / Math.log10(100_010)) * 20);
}

function recencyScore(s: SkillSearchResult): number {
  const t = Date.parse(s.updatedAt);
  if (Number.isNaN(t)) return 0;
  const age = Date.now() - t;
  if (age <= THREE_MONTHS_MS) return 15;
  const year = 365 * 24 * 60 * 60 * 1000;
  return Math.max(0, 15 * (1 - Math.min(1, (age - THREE_MONTHS_MS) / year)));
}

/** Up to 15 pts: strong SKILL.md / manifest signal (description + optional compatibility hints). */
function skillMdQualityScore(s: SkillSearchResult): number {
  const richDesc = s.description.length >= 40;
  const hasCompat = s.compatibility.length > 0;
  if (richDesc && hasCompat) return 15;
  if (richDesc) return 12;
  if (s.description.length >= 20) return 8;
  if (s.description.length >= 10) return 4;
  return 0;
}

function authorScore(s: SkillSearchResult): number {
  const blob = `${s.author} ${s.url}`.toLowerCase();
  if (KNOWN_ORGS.some((o) => blob.includes(o))) return 10;
  if (s.source === 'github' && !s.url.includes('gist.')) return 4;
  return 0;
}

function totalScore(query: string, s: SkillSearchResult): number {
  const raw =
    relevanceScore(query, s) +
    popularityScore(s) +
    recencyScore(s) +
    skillMdQualityScore(s) +
    authorScore(s);
  return Math.min(100, Math.round(raw));
}

function dedupeSkills(items: SkillSearchResult[]): SkillSearchResult[] {
  const byName = new Map<string, SkillSearchResult>();
  for (const s of items) {
    const key = normalizeName(s.name);
    const cur = byName.get(key);
    if (!cur || s.stars > cur.stars || (s.stars === cur.stars && s.source === 'github')) {
      byName.set(key, s);
    }
  }
  return [...byName.values()];
}

function safeParseSkill(raw: unknown): SkillSearchResult | null {
  const p = skillSearchResultSchema.safeParse(raw);
  return p.success ? p.data : null;
}

/**
 * Opens the SQLite file used for discovery rank cache and snapshots, and runs migrations.
 */
export function createDiscoveryStore(dbPath: string): { store: DiscoverySqliteStore; db: Database.Database } {
  const db = openDatabase(dbPath);
  runMigrations(db, migrationsDirectory());
  return { store: new DiscoverySqliteStore(db), db };
}

/**
 * Discovers skills from GitHub, npm, and the local snapshot table in parallel,
 * deduplicates, scores, returns the top 5–10 rows, and writes a 24h ranked cache.
 *
 * @param query - User search string.
 * @param options - Limits, offline mode, GitHub token, SQLite path or injected store.
 */
export async function discoverSkills(
  query: string,
  options?: DiscoveryOptions,
): Promise<RankedSkillResult[]> {
  const q = query.trim();
  if (!q) return [];

  const limit = Math.min(10, Math.max(5, options?.limit ?? 10));
  let ownedDb: Database.Database | null = null;
  let store: DiscoverySqliteStore | null = options?.store ?? null;

  if (!store && options?.cacheDbPath) {
    const o = createDiscoveryStore(options.cacheDbPath);
    ownedDb = o.db;
    store = o.store;
  }

  try {
    if (!options?.skipCache && store) {
      const cached = store.getRankedCache(q);
      if (cached && cached.length > 0) {
        return cached.slice(0, limit);
      }
    }

    const offline = options?.offline ?? false;
    const gh = offline
      ? Promise.resolve([] as SkillSearchResult[])
      : searchGitHub(q, options).catch(() => [] as SkillSearchResult[]);
    const np = offline
      ? Promise.resolve([] as SkillSearchResult[])
      : searchNpm(q, options?.fetchImpl).catch(() => [] as SkillSearchResult[]);
    const ca = store
      ? searchCache(q, store).catch(() => [] as SkillSearchResult[])
      : Promise.resolve([] as SkillSearchResult[]);

    const settled = await Promise.allSettled([gh, np, ca]);
    const merged: SkillSearchResult[] = [];
    for (const s of settled) {
      if (s.status === 'fulfilled') {
        for (const item of s.value) {
          const ok = safeParseSkill(item);
          if (ok) merged.push(ok);
        }
      }
    }

    const deduped = dedupeSkills(merged);
    const ranked: RankedSkillResult[] = deduped
      .map((s) => ({
        ...s,
        score: totalScore(q, s),
        rank: 0,
      }))
      .sort((a, b) => b.score - a.score || b.stars - a.stars)
      .slice(0, limit)
      .map((r, i) => ({ ...r, rank: i + 1 }));

    if (store && ranked.length > 0) {
      store.setRankedCache(q, ranked);
      store.upsertSnapshots(ranked);
    }

    return ranked;
  } finally {
    if (ownedDb) ownedDb.close();
  }
}
