import { createDiscoveryStore } from '../discovery';
import type { RankedSkillResult } from '../models';

describe('DiscoverySqliteStore', () => {
  it('returns null for missing cache', () => {
    const { store, db } = createDiscoveryStore(':memory:');
    try {
      expect(store.getRankedCache('nope')).toBeNull();
    } finally {
      db.close();
    }
  });

  it('returns null when ranked cache is expired', () => {
    const { store, db } = createDiscoveryStore(':memory:');
    try {
      const past = new Date(Date.now() - 86400_000).toISOString();
      const dbi = db;
      dbi.prepare('INSERT INTO discovery_rank_cache (query_norm, results_json, expires_at) VALUES (?, ?, ?)').run(
        'old',
        '[]',
        past,
      );
      expect(store.getRankedCache('old')).toBeNull();
    } finally {
      db.close();
    }
  });

  it('round-trips ranked cache within TTL', () => {
    const { store, db } = createDiscoveryStore(':memory:');
    try {
      const ranked: RankedSkillResult[] = [
        {
          name: 'x',
          description: 'd',
          source: 'github',
          url: 'https://github.com/x',
          stars: 1,
          updatedAt: new Date().toISOString(),
          installCmd: 'i',
          compatibility: [],
          author: 'a',
          license: 'MIT',
          score: 80,
          rank: 1,
        },
      ];
      store.setRankedCache('my query', ranked);
      expect(store.getRankedCache('my query')).toEqual(ranked);
    } finally {
      db.close();
    }
  });

  it('ignores malformed JSON in ranked cache', () => {
    const { store, db } = createDiscoveryStore(':memory:');
    try {
      const future = new Date(Date.now() + 86400_000).toISOString();
      db.prepare('INSERT INTO discovery_rank_cache (query_norm, results_json, expires_at) VALUES (?, ?, ?)').run(
        'badjson',
        'not-json',
        future,
      );
      expect(store.getRankedCache('badjson')).toBeNull();
    } finally {
      db.close();
    }
  });

  it('searchSnapshots escapes LIKE metacharacters', () => {
    const { store, db } = createDiscoveryStore(':memory:');
    try {
      store.upsertSnapshots([
        {
          name: 'pct_skill',
          description: 'd',
          source: 'cache',
          url: 'u',
          stars: 0,
          updatedAt: new Date().toISOString(),
          installCmd: 'i',
          compatibility: [],
          author: 'a',
          license: 'MIT',
        },
      ]);
      expect(store.searchSnapshots('%')).toEqual([]);
    } finally {
      db.close();
    }
  });
});
