import type { HttpFetch } from '../models';
import { searchNpm } from '../sources/npm-source';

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

const searchHit = {
  package: {
    name: '@acme/claude-skill-demo',
    description: 'demo',
    keywords: ['claude-skill', 'skill'],
    date: '2025-01-15T00:00:00.000Z',
    links: { npm: 'https://www.npmjs.com/package/@acme/claude-skill-demo' },
    publisher: { username: 'acme' },
  },
  score: { final: 0.42 },
};

const packument = {
  name: '@acme/claude-skill-demo',
  description: 'from packument',
  license: 'Apache-2.0',
  author: { name: 'Acme Corp' },
  'dist-tags': { latest: '1.0.0' },
  versions: {
    '1.0.0': {
      description: 'v1 desc',
      license: 'Apache-2.0',
      keywords: ['claude-skill'],
      engines: { node: '>=18' },
    },
  },
  time: { '1.0.0': '2025-01-20T00:00:00.000Z' },
};

describe('searchNpm', () => {
  it('returns [] for blank query', async () => {
    await expect(searchNpm('   ')).resolves.toEqual([]);
  });

  it('filters out packages without skill keywords', async () => {
    const mock: HttpFetch = async (url: string) => {
      if (url.includes('/-/v1/search')) {
        return jsonRes({
          objects: [
            searchHit,
            {
              package: { name: 'not-a-skill', keywords: ['utility'], links: {} },
              score: { final: 0.9 },
            },
          ],
        });
      }
      if (url.startsWith('https://registry.npmjs.org/@acme')) {
        return jsonRes(packument);
      }
      return jsonRes({}, 404);
    };
    const rows = await searchNpm('demo', mock);
    expect(rows).toHaveLength(1);
    expect(rows[0]?.name).toBe('@acme/claude-skill-demo');
    expect(rows[0]?.compatibility.some((c) => c.startsWith('node>='))).toBe(true);
  });

  it('accepts "skill" keyword', async () => {
    const hit = {
      ...searchHit,
      package: { ...searchHit.package, keywords: ['skill'], name: 'plain-skill' },
    };
    const mock: HttpFetch = async (url: string) => {
      if (url.includes('/-/v1/search')) {
        return jsonRes({ objects: [hit] });
      }
      if (url.includes('registry.npmjs.org/plain-skill')) {
        return jsonRes({
          name: 'plain-skill',
          'dist-tags': { latest: '1.0.0' },
          versions: { '1.0.0': {} },
          time: { '1.0.0': '2025-01-01T00:00:00.000Z' },
        });
      }
      return jsonRes({}, 404);
    };
    const rows = await searchNpm('x', mock);
    expect(rows).toHaveLength(1);
  });

  it('throws on HTTP error', async () => {
    const mock: HttpFetch = async () => jsonRes({ error: 'x' }, 500);
    await expect(searchNpm('q', mock)).rejects.toThrow(/npm search failed/);
  });

  it('throws on malformed search JSON', async () => {
    const mock: HttpFetch = async () => ({
      ok: true,
      status: 200,
      statusText: 'OK',
      headers: { get: () => null },
      json: async () => {
        throw new SyntaxError('bad');
      },
      text: async () => 'x',
    });
    await expect(searchNpm('q', mock)).rejects.toThrow(/malformed JSON/);
  });

  it('skips package when packument fetch fails', async () => {
    const mock: HttpFetch = async (url: string) => {
      if (url.includes('/-/v1/search')) {
        return jsonRes({ objects: [searchHit] });
      }
      return jsonRes({}, 404);
    };
    await expect(searchNpm('demo', mock)).resolves.toEqual([]);
  });

  it('includes claude-skill in search text parameter', async () => {
    let captured = '';
    const mock: HttpFetch = async (url: string) => {
      if (url.includes('/-/v1/search')) {
        captured = url;
        return jsonRes({ objects: [] });
      }
      return jsonRes({}, 404);
    };
    await searchNpm('hello-world', mock);
    expect(decodeURIComponent(captured)).toMatch(/claude-skill/i);
    expect(captured).toContain('hello-world');
  });

  it('reads string author from packument', async () => {
    const mock: HttpFetch = async (url: string) => {
      if (url.includes('/-/v1/search')) {
        return jsonRes({
          objects: [
            {
              package: {
                name: 'str-author-pkg',
                keywords: ['skill'],
                links: { npm: 'https://www.npmjs.com/package/str-author-pkg' },
              },
              score: { final: 0.1 },
            },
          ],
        });
      }
      if (url.includes('str-author-pkg')) {
        return jsonRes({
          name: 'str-author-pkg',
          author: 'String Author',
          'dist-tags': { latest: '1.0.0' },
          versions: { '1.0.0': { description: 'd' } },
          time: { '1.0.0': '2025-01-01T00:00:00.000Z' },
        });
      }
      return jsonRes({}, 404);
    };
    const rows = await searchNpm('x', mock);
    expect(rows[0]?.author).toBe('String Author');
  });

  it('skips package when packument JSON is invalid', async () => {
    const mock: HttpFetch = async (url: string) => {
      if (url.includes('/-/v1/search')) {
        return jsonRes({ objects: [searchHit] });
      }
      return {
        ok: true,
        status: 200,
        statusText: 'OK',
        headers: { get: () => null },
        json: async () => {
          throw new Error('parse');
        },
        text: async () => '',
      };
    };
    await expect(searchNpm('demo', mock)).resolves.toEqual([]);
  });
});
