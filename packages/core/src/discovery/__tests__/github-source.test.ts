import type { HttpFetch } from '../models';
import { searchGitHub } from '../sources/github-source';

function jsonRes(
  data: unknown,
  status: number = 200,
  headers: { get(name: string): string | null } = { get: () => null },
): Awaited<ReturnType<HttpFetch>> {
  const code = status;
  return {
    ok: code >= 200 && code < 300,
    status: code,
    statusText: code === 200 ? 'OK' : 'Err',
    headers,
    json: async () => data,
    text: async () => (typeof data === 'string' ? data : JSON.stringify(data)),
  };
}

const sampleItem = {
  name: 'SKILL.md',
  path: 'pkg/SKILL.md',
  sha: 'abc',
  html_url: 'https://github.com/acme/foo/blob/main/pkg/SKILL.md',
  repository: {
    full_name: 'acme/foo',
    description: 'demo repo',
    stargazers_count: 50,
    updated_at: '2025-02-01T00:00:00Z',
    default_branch: 'main',
  },
};

const skillMd = `---
name: Demo Skill
description: A demonstration skill for tests
license: MIT
compatibility: node, claude-code
---
# Demo Skill
`;

describe('searchGitHub', () => {
  it('returns [] for blank query', async () => {
    await expect(searchGitHub('  ')).resolves.toEqual([]);
  });

  it('fetches code search and hydrates SKILL.md', async () => {
    const enc = Buffer.from(skillMd, 'utf8').toString('base64');
    const mock: HttpFetch = async (url: string) => {
      if (url.includes('/search/code')) {
        return jsonRes({ items: [sampleItem], total_count: 1, incomplete_results: false });
      }
      if (url.includes('/repos/acme/foo/contents/')) {
        return jsonRes({ encoding: 'base64', content: enc });
      }
      return jsonRes({}, 404);
    };
    const rows = await searchGitHub('demo', { fetchImpl: mock, maxRetries: 1 });
    expect(rows).toHaveLength(1);
    expect(rows[0]?.name).toBe('Demo Skill');
    expect(rows[0]?.source).toBe('github');
    expect(rows[0]?.license).toBe('MIT');
    expect(rows[0]?.compatibility).toContain('node');
  });

  it('paginates up to maxPages', async () => {
    const pages: number[] = [];
    const perPage = 2;
    const mock: HttpFetch = async (url: string) => {
      if (url.includes('/search/code')) {
        const page = Number(new URL(url).searchParams.get('page') ?? '1');
        pages.push(page);
        if (page === 1) {
          return jsonRes({
            items: [
              { ...sampleItem, path: 'a/SKILL.md', html_url: 'https://github.com/acme/foo/blob/main/a/SKILL.md' },
              { ...sampleItem, path: 'b/SKILL.md', html_url: 'https://github.com/acme/foo/blob/main/b/SKILL.md' },
            ],
            total_count: 5,
            incomplete_results: false,
          });
        }
        if (page === 2) {
          return jsonRes({
            items: [{ ...sampleItem, path: 'c/SKILL.md', html_url: 'https://github.com/acme/foo/blob/main/c/SKILL.md' }],
            total_count: 5,
            incomplete_results: false,
          });
        }
        return jsonRes({ items: [], total_count: 5, incomplete_results: false });
      }
      if (url.includes('/repos/') && url.includes('/contents/')) {
        return jsonRes({ encoding: 'base64', content: Buffer.from('# X\n', 'utf8').toString('base64') });
      }
      return jsonRes({}, 404);
    };
    const rows = await searchGitHub('x', { fetchImpl: mock, maxPages: 3, perPage });
    expect(pages).toEqual([1, 2]);
    expect(rows.length).toBe(3);
  });

  it('retries on 429 then succeeds', async () => {
    let searchCalls = 0;
    const enc = Buffer.from(skillMd, 'utf8').toString('base64');
    const mock: HttpFetch = async (url: string) => {
      if (url.includes('/search/code')) {
        searchCalls += 1;
        if (searchCalls === 1) {
          return jsonRes({}, 429, { get: (n) => (n.toLowerCase() === 'retry-after' ? '0' : null) });
        }
        return jsonRes({ items: [sampleItem], total_count: 1, incomplete_results: false });
      }
      if (url.includes('/repos/acme/foo/contents/')) {
        return jsonRes({ encoding: 'base64', content: enc });
      }
      return jsonRes({}, 404);
    };
    const rows = await searchGitHub('demo', { fetchImpl: mock, maxRetries: 3, initialBackoffMs: 1 });
    expect(searchCalls).toBe(2);
    expect(rows).toHaveLength(1);
  });

  it('throws when first code-search page fails', async () => {
    const mock: HttpFetch = async (url: string) => {
      if (url.includes('/search/code')) {
        return jsonRes({ message: 'nope' }, 401);
      }
      return jsonRes({}, 404);
    };
    await expect(searchGitHub('q', { fetchImpl: mock, maxRetries: 0 })).rejects.toThrow(/GitHub code search failed/);
  });

  it('stops pagination on 422', async () => {
    const mock: HttpFetch = async (url: string) => {
      if (url.includes('/search/code')) {
        const page = new URL(url).searchParams.get('page');
        if (page === '1') {
          return jsonRes({
            items: [{ ...sampleItem, path: 'one/SKILL.md' }],
            total_count: 99,
            incomplete_results: false,
          });
        }
        return jsonRes({}, 422);
      }
      if (url.includes('/contents/')) {
        return jsonRes({ encoding: 'base64', content: Buffer.from('# A', 'utf8').toString('base64') });
      }
      return jsonRes({}, 404);
    };
    const rows = await searchGitHub('q', { fetchImpl: mock, maxPages: 3, perPage: 30 });
    expect(rows.length).toBeGreaterThanOrEqual(1);
  });

  it('skips page when JSON is malformed', async () => {
    const mock: HttpFetch = async (url: string) => {
      if (url.includes('/search/code')) {
        return {
          ok: true,
          status: 200,
          statusText: 'OK',
          headers: { get: () => null },
          json: async () => {
            throw new SyntaxError('bad json');
          },
          text: async () => 'not-json',
        };
      }
      return jsonRes({}, 404);
    };
    await expect(searchGitHub('q', { fetchImpl: mock })).resolves.toEqual([]);
  });

  it('still emits a row when SKILL.md fetch fails', async () => {
    const mock: HttpFetch = async (url: string) => {
      if (url.includes('/search/code')) {
        return jsonRes({ items: [sampleItem], total_count: 1, incomplete_results: false });
      }
      return jsonRes({}, 500);
    };
    const rows = await searchGitHub('demo', { fetchImpl: mock, maxRetries: 0 });
    expect(rows).toHaveLength(1);
    expect(rows[0]?.description).toContain('demo repo');
  });

  it('retries on 403 when rate limit exhausted header', async () => {
    let n = 0;
    const enc = Buffer.from(skillMd, 'utf8').toString('base64');
    const mock: HttpFetch = async (url: string) => {
      if (url.includes('/search/code')) {
        n += 1;
        if (n === 1) {
          return jsonRes({ message: 'rate' }, 403, {
            get: (name) => (name.toLowerCase() === 'x-ratelimit-remaining' ? '0' : null),
          });
        }
        return jsonRes({ items: [sampleItem], total_count: 1, incomplete_results: false });
      }
      if (url.includes('/repos/acme/foo/contents/')) {
        return jsonRes({ encoding: 'base64', content: enc });
      }
      return jsonRes({}, 404);
    };
    const rows = await searchGitHub('demo', { fetchImpl: mock, maxRetries: 2, initialBackoffMs: 1 });
    expect(n).toBeGreaterThanOrEqual(2);
    expect(rows).toHaveLength(1);
  });

  it('uses download_url when contents payload has no base64', async () => {
    const mock: HttpFetch = async (url: string) => {
      if (url.includes('/search/code')) {
        return jsonRes({ items: [sampleItem], total_count: 1, incomplete_results: false });
      }
      if (url.includes('/repos/acme/foo/contents/')) {
        return jsonRes({
          encoding: 'none',
          download_url: 'https://raw.githubusercontent.com/acme/foo/main/pkg/SKILL.md',
        });
      }
      if (url.includes('raw.githubusercontent.com')) {
        return jsonRes(skillMd, 200);
      }
      return jsonRes({}, 404);
    };
    const rows = await searchGitHub('demo', { fetchImpl: mock, maxRetries: 1 });
    expect(rows[0]?.name).toBe('Demo Skill');
  });

  it('continues pagination after transient 500 on later page', async () => {
    let pageCalls = 0;
    const mock: HttpFetch = async (url: string) => {
      if (url.includes('/search/code')) {
        pageCalls += 1;
        const page = Number(new URL(url).searchParams.get('page') ?? '1');
        if (page === 2) {
          return jsonRes({}, 500);
        }
        if (page === 1) {
          return jsonRes({
            items: [
              { ...sampleItem, path: 'a/SKILL.md' },
              { ...sampleItem, path: 'b/SKILL.md', html_url: 'https://github.com/acme/foo/blob/main/b/SKILL.md' },
            ],
            total_count: 4,
            incomplete_results: false,
          });
        }
        if (page === 3) {
          return jsonRes({
            items: [{ ...sampleItem, path: 'c/SKILL.md', html_url: 'https://github.com/acme/foo/blob/main/c/SKILL.md' }],
            total_count: 4,
            incomplete_results: false,
          });
        }
        return jsonRes({ items: [], total_count: 4, incomplete_results: false });
      }
      if (url.includes('/contents/')) {
        return jsonRes({ encoding: 'base64', content: Buffer.from('# X\n', 'utf8').toString('base64') });
      }
      return jsonRes({}, 404);
    };
    const rows = await searchGitHub('x', { fetchImpl: mock, maxPages: 3, perPage: 2, maxRetries: 2, initialBackoffMs: 1 });
    expect(pageCalls).toBeGreaterThanOrEqual(2);
    expect(rows.length).toBeGreaterThanOrEqual(1);
  });

  it('falls back to raw host when contents API returns empty JSON object', async () => {
    const mock: HttpFetch = async (url: string) => {
      if (url.includes('/search/code')) {
        return jsonRes({ items: [sampleItem], total_count: 1, incomplete_results: false });
      }
      if (url.includes('/repos/acme/foo/contents/')) {
        return jsonRes({}, 200);
      }
      if (url.includes('raw.githubusercontent.com')) {
        return {
          ok: true,
          status: 200,
          statusText: 'OK',
          headers: { get: () => null },
          json: async () => ({}),
          text: async () => skillMd,
        };
      }
      return jsonRes({}, 404);
    };
    const rows = await searchGitHub('demo', { fetchImpl: mock, maxRetries: 1 });
    expect(rows[0]?.name).toBe('Demo Skill');
  });

  it('retries when the HTTP client throws', async () => {
    let calls = 0;
    const mock: HttpFetch = async (url: string) => {
      if (url.includes('/search/code')) {
        calls += 1;
        if (calls === 1) throw new Error('econnreset');
        return jsonRes({ items: [], total_count: 0, incomplete_results: false });
      }
      return jsonRes({}, 404);
    };
    await expect(searchGitHub('z', { fetchImpl: mock, maxRetries: 2, initialBackoffMs: 1 })).resolves.toEqual([]);
    expect(calls).toBeGreaterThanOrEqual(2);
  });

  it('uses Retry-After header when GitHub returns 429', async () => {
    let n = 0;
    const mock: HttpFetch = async (url: string) => {
      if (url.includes('/search/code')) {
        n += 1;
        if (n === 1) {
          return jsonRes({}, 429, {
            get: (name) => (name.toLowerCase() === 'retry-after' ? '1' : null),
          });
        }
        return jsonRes({ items: [], total_count: 0, incomplete_results: false });
      }
      return jsonRes({}, 404);
    };
    await searchGitHub('z', { fetchImpl: mock, maxRetries: 2, initialBackoffMs: 1 });
    expect(n).toBe(2);
  });

  it('throws when rate limit persists beyond retry budget', async () => {
    const mock: HttpFetch = async (url: string) => {
      if (url.includes('/search/code')) {
        return jsonRes({}, 429, { get: () => null });
      }
      return jsonRes({}, 404);
    };
    await expect(searchGitHub('z', { fetchImpl: mock, maxRetries: 0 })).rejects.toThrow(/rate limited/);
  });
});
