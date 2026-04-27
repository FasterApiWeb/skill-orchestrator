import fs from 'fs';
import os from 'os';
import path from 'path';

import type { HttpFetch, SkillSearchResult } from '../models';
import { createDiscoveryStore, discoverSkills } from '../discovery';

function jsonRes(data: unknown, status = 200): Awaited<ReturnType<HttpFetch>> {
  return {
    ok: status >= 200 && status < 300,
    status,
    statusText: status === 200 ? 'OK' : 'Err',
    headers: { get: () => null },
    json: async () => data,
    text: async () => JSON.stringify(data),
  };
}

const ghItem = (pathSuffix: string, stars: number) => ({
  name: 'SKILL.md',
  path: `${pathSuffix}/SKILL.md`,
  sha: 'x',
  html_url: `https://github.com/acme/r/blob/main/${pathSuffix}/SKILL.md`,
  repository: {
    full_name: 'acme/r',
    description: 'repo',
    stargazers_count: stars,
    updated_at: new Date().toISOString(),
    default_branch: 'main',
  },
});

const skillMd = (title: string) =>
  `---\nname: ${title}\ndescription: ${title} long description for scoring checks\nlicense: MIT\n---\n# ${title}\n`;

function buildMockFetch(opts: {
  githubNames: { path: string; stars: number; title: string }[];
  npmNames?: { name: string; stars: number }[];
}): HttpFetch {
  const npm = opts.npmNames ?? [];
  return async (url: string) => {
    if (url.includes('/search/code')) {
      return jsonRes({
        items: opts.githubNames.map((g) => ghItem(g.path, g.stars)),
        total_count: opts.githubNames.length,
        incomplete_results: false,
      });
    }
    if (url.includes('/search/code') === false && url.includes('api.github.com/repos/') && url.includes('/contents/')) {
      const title =
        opts.githubNames.find((g) => {
          const key = `${encodeURIComponent(g.path)}%2FSKILL.md`;
          return url.includes(key) || url.includes(`${g.path}/SKILL.md`);
        })?.title ??
        opts.githubNames[0]?.title ??
        'Skill';
      return jsonRes({
        encoding: 'base64',
        content: Buffer.from(skillMd(title), 'utf8').toString('base64'),
      });
    }
    if (url.includes('/-/v1/search')) {
      return jsonRes({
        objects: npm.map((n) => ({
          package: {
            name: n.name,
            description: 'npm side',
            keywords: ['claude-skill'],
            date: new Date().toISOString(),
            links: { npm: `https://www.npmjs.com/package/${n.name}` },
          },
          score: { final: n.stars / 10_000 },
        })),
      });
    }
    if (url.includes('registry.npmjs.org') && !url.includes('search')) {
      const nameMatch = /registry\.npmjs\.org\/((?:@[^/]+\/)?[^/?]+)/.exec(url);
      const pkgName = nameMatch?.[1]?.replace('%2F', '/') ?? '';
      return jsonRes({
        name: pkgName,
        'dist-tags': { latest: '1.0.0' },
        versions: {
          '1.0.0': { description: 'npm side', keywords: ['claude-skill'] },
        },
        time: { '1.0.0': new Date().toISOString() },
      });
    }
    return jsonRes({}, 404);
  };
}

describe('discoverSkills', () => {
  it('returns [] for empty query', async () => {
    const { store, db } = createDiscoveryStore(':memory:');
    try {
      await expect(discoverSkills('  ', { store })).resolves.toEqual([]);
    } finally {
      db.close();
    }
  });

  it('dedupes by normalized name and keeps higher stars', async () => {
    const { store, db } = createDiscoveryStore(':memory:');
    try {
      const fetchImpl = buildMockFetch({
        githubNames: [{ path: 'a', stars: 100, title: 'Dup Skill' }],
        npmNames: [{ name: 'dup-skill', stars: 1 }],
      });
      const rows = await discoverSkills('dup', { store, fetchImpl, limit: 10, skipCache: true });
      const dup = rows.filter((r) => r.name.toLowerCase().includes('dup'));
      expect(dup.length).toBeLessThanOrEqual(1);
      expect(rows[0]?.stars).toBeGreaterThanOrEqual(50);
    } finally {
      db.close();
    }
  });

  it('ranks a better name match above a weaker one', async () => {
    const { store, db } = createDiscoveryStore(':memory:');
    try {
      const fetchImpl = async (url: string) => {
        if (url.includes('/search/code')) {
          return jsonRes({
            items: [
              ghItem('zeta', 10),
              ghItem('uniquequerymarker', 10),
            ],
            total_count: 2,
            incomplete_results: false,
          });
        }
        if (url.includes('/contents/')) {
          const isMarker = url.includes('uniquequerymarker');
          const body = skillMd(isMarker ? 'uniquequerymarker skill' : 'other thing');
          return jsonRes({ encoding: 'base64', content: Buffer.from(body, 'utf8').toString('base64') });
        }
        return jsonRes({}, 404);
      };
      const rows = await discoverSkills('uniquequerymarker', { store, fetchImpl, limit: 10, skipCache: true });
      expect(rows[0]?.name.toLowerCase()).toContain('uniquequerymarker');
    } finally {
      db.close();
    }
  });

  it('serves ranked results from SQLite cache on second call', async () => {
    const { store, db } = createDiscoveryStore(':memory:');
    try {
      let calls = 0;
      const fetchImpl: HttpFetch = async (url: string) => {
        calls += 1;
        return buildMockFetch({
          githubNames: [{ path: 'c', stars: 5, title: 'Cached Skill' }],
        })(url);
      };
      const first = await discoverSkills('cached-skill-test', { store, fetchImpl, limit: 10 });
      const n1 = calls;
      expect(first.length).toBeGreaterThan(0);
      const second = await discoverSkills('cached-skill-test', { store, fetchImpl, limit: 10 });
      expect(second).toEqual(first);
      expect(calls).toBe(n1);
    } finally {
      db.close();
    }
  });

  it('tolerates GitHub failures and still returns npm results', async () => {
    const { store, db } = createDiscoveryStore(':memory:');
    try {
      const fetchImpl: HttpFetch = async (url: string) => {
        if (url.includes('/search/code')) {
          throw new Error('github down');
        }
        return buildMockFetch({
          githubNames: [{ path: 'x', stars: 1, title: 'Fallback' }],
          npmNames: [{ name: 'npm-only-skill', stars: 50 }],
        })(url);
      };
      const rows = await discoverSkills('npm-only', {
        store,
        fetchImpl,
        limit: 10,
        skipCache: true,
        maxRetries: 0,
        initialBackoffMs: 1,
      });
      expect(rows.some((r) => r.source === 'npm')).toBe(true);
    } finally {
      db.close();
    }
  });

  it('tolerates cache store read errors', async () => {
    const { store, db } = createDiscoveryStore(':memory:');
    try {
      const spy = jest.spyOn(store, 'searchSnapshots').mockImplementation(() => {
        throw new Error('disk full');
      });
      const fetchImpl = buildMockFetch({
        githubNames: [{ path: 'solo', stars: 10, title: 'Solo Skill' }],
      });
      const rows = await discoverSkills('solo', { store, fetchImpl, limit: 10, skipCache: true });
      expect(rows.length).toBeGreaterThan(0);
      spy.mockRestore();
    } finally {
      db.close();
    }
  });

  it('applies recency and SKILL.md quality sub-scores', async () => {
    const { store, db } = createDiscoveryStore(':memory:');
    try {
      const ancient = new Date(Date.now() - 400 * 24 * 60 * 60 * 1000).toISOString();
      store.upsertSnapshots([
        {
          name: 'rich-new',
          description: 'x'.repeat(45),
          source: 'cache',
          url: 'https://example.com/rich',
          stars: 2,
          updatedAt: new Date().toISOString(),
          installCmd: 'i',
          compatibility: ['claude-code'],
          author: 'a',
          license: 'MIT',
        },
        {
          name: 'old-shallow',
          description: 'short',
          source: 'cache',
          url: 'https://example.com/old',
          stars: 100,
          updatedAt: ancient,
          installCmd: 'i',
          compatibility: [],
          author: 'a',
          license: 'MIT',
        },
        {
          name: 'bad-date',
          description: 'tiny',
          source: 'cache',
          url: 'https://example.com/bad',
          stars: 5,
          updatedAt: 'not-an-iso-date',
          installCmd: 'i',
          compatibility: [],
          author: 'a',
          license: 'MIT',
        },
        {
          name: 'mid-desc',
          description: 'x'.repeat(25),
          source: 'cache',
          url: 'https://example.com/mid',
          stars: 3,
          updatedAt: new Date().toISOString(),
          installCmd: 'i',
          compatibility: [],
          author: 'a',
          license: 'MIT',
        },
        {
          name: 'thin-desc',
          description: 'x'.repeat(12),
          source: 'cache',
          url: 'https://example.com/thin',
          stars: 4,
          updatedAt: new Date().toISOString(),
          installCmd: 'i',
          compatibility: [],
          author: 'a',
          license: 'MIT',
        },
      ]);
      const rows = await discoverSkills('cache', { store, offline: true, skipCache: true, limit: 10 });
      expect(rows[0]?.name).toBe('rich-new');
      expect(rows.length).toBe(5);
    } finally {
      db.close();
    }
  });

  it('uses offline cache snapshots when network is skipped', async () => {
    const { store, db } = createDiscoveryStore(':memory:');
    try {
      const snap: SkillSearchResult = {
        name: 'offline-gem',
        description: 'offline gem description',
        source: 'cache',
        url: 'https://example.com/offline-gem',
        stars: 0,
        updatedAt: new Date().toISOString(),
        installCmd: 'npm i offline-gem',
        compatibility: [],
        author: 'local',
        license: 'MIT',
      };
      store.upsertSnapshots([snap]);
      let calls = 0;
      const fetchImpl: HttpFetch = async () => {
        calls += 1;
        return jsonRes({}, 500);
      };
      const rows = await discoverSkills('offline-gem', { store, fetchImpl, offline: true, skipCache: true, limit: 10 });
      expect(calls).toBe(0);
      expect(rows.some((r) => r.name === 'offline-gem')).toBe(true);
    } finally {
      db.close();
    }
  });

  it('drops malformed rows from sources', async () => {
    const { store, db } = createDiscoveryStore(':memory:');
    try {
      const fetchImpl: HttpFetch = async (url: string) => {
        if (url.includes('/search/code')) {
          return jsonRes({
            items: [ghItem('ok', 1)],
            total_count: 1,
            incomplete_results: false,
          });
        }
        if (url.includes('/contents/')) {
          return jsonRes({ encoding: 'base64', content: Buffer.from(skillMd('Ok'), 'utf8').toString('base64') });
        }
        if (url.includes('/-/v1/search')) {
          return jsonRes({
            objects: [
              {
                package: {
                  name: '',
                  keywords: ['claude-skill'],
                  links: {},
                },
                score: { final: 0.1 },
              },
            ],
          });
        }
        return jsonRes({}, 404);
      };
      const rows = await discoverSkills('okskill', { store, fetchImpl, limit: 10, skipCache: true });
      expect(rows.every((r) => r.name.length > 0)).toBe(true);
    } finally {
      db.close();
    }
  });

  it('clamps limit between 5 and 10', async () => {
    const { store, db } = createDiscoveryStore(':memory:');
    try {
      const fetchImpl = buildMockFetch({
        githubNames: [
          { path: 'a', stars: 1, title: 'S1' },
          { path: 'b', stars: 2, title: 'S2' },
          { path: 'c', stars: 3, title: 'S3' },
          { path: 'd', stars: 4, title: 'S4' },
          { path: 'e', stars: 5, title: 'S5' },
          { path: 'f', stars: 6, title: 'S6' },
        ],
      });
      const rows = await discoverSkills('many', { store, fetchImpl, limit: 3, skipCache: true });
      expect(rows.length).toBe(5);
      const rows10 = await discoverSkills('many2', { store, fetchImpl, limit: 99, skipCache: true });
      expect(rows10.length).toBeLessThanOrEqual(10);
    } finally {
      db.close();
    }
  });

  it('boosts score for known org in URL', async () => {
    const { store, db } = createDiscoveryStore(':memory:');
    try {
      const base = ghItem('anthropic-skill', 5);
      const item = {
        ...base,
        html_url: 'https://github.com/anthropic/skills/blob/main/anthropic-skill/SKILL.md',
        repository: {
          ...base.repository,
          full_name: 'anthropic/skills',
        },
      };
      const fetchImpl: HttpFetch = async (url: string) => {
        if (url.includes('/search/code')) {
          return jsonRes({ items: [item], total_count: 1, incomplete_results: false });
        }
        if (url.includes('/contents/')) {
          return jsonRes({
            encoding: 'base64',
            content: Buffer.from(skillMd('Anthropic Skill'), 'utf8').toString('base64'),
          });
        }
        return jsonRes({}, 404);
      };
      const rows = await discoverSkills('skill', { store, fetchImpl, limit: 10, skipCache: true });
      expect(rows[0]?.score).toBeGreaterThanOrEqual(10);
    } finally {
      db.close();
    }
  });

  it('persists cache to a temp db path', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'so-disc-'));
    const dbFile = path.join(dir, 'r.db');
    try {
      const fetchImpl = buildMockFetch({
        githubNames: [{ path: 'p', stars: 3, title: 'Path Skill' }],
      });
      const first = await discoverSkills('pathskill', { cacheDbPath: dbFile, fetchImpl, limit: 10, skipCache: true });
      expect(first.length).toBeGreaterThan(0);
      const second = await discoverSkills('pathskill', { cacheDbPath: dbFile, limit: 10 });
      expect(second).toEqual(first);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
