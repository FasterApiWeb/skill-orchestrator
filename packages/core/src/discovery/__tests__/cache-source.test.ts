import { createDiscoveryStore } from '../discovery';
import { searchCache } from '../sources/cache-source';

describe('searchCache', () => {
  it('returns snapshots matching query', async () => {
    const { store, db } = createDiscoveryStore(':memory:');
    try {
      store.upsertSnapshots([
        {
          name: 'alpha-skill',
          description: 'Alpha skill for cache tests',
          source: 'npm',
          url: 'https://npm.im/alpha-skill',
          stars: 1,
          updatedAt: new Date().toISOString(),
          installCmd: 'npm i alpha-skill',
          compatibility: [],
          author: 'a',
          license: 'MIT',
        },
      ]);
      const rows = await searchCache('alpha', store);
      expect(rows.some((r) => r.name === 'alpha-skill')).toBe(true);
    } finally {
      db.close();
    }
  });

  it('returns empty array for blank query via store', async () => {
    const { store, db } = createDiscoveryStore(':memory:');
    try {
      await expect(searchCache('   ', store)).resolves.toEqual([]);
    } finally {
      db.close();
    }
  });
});
