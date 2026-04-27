/**
 * Covers default `node-fetch` wiring via dynamic imports so other suites keep a clean module cache.
 */

import type { SearchOptions } from '../models';

function emptyGithubSearchResponse() {
  return {
    ok: true,
    status: 200,
    statusText: 'OK',
    headers: { get: () => null },
    json: async () => ({ total_count: 0, incomplete_results: false, items: [] }),
    text: async () => '',
  };
}

function emptyNpmSearchResponse() {
  return {
    ok: true,
    status: 200,
    statusText: 'OK',
    headers: { get: () => null },
    json: async () => ({ objects: [] }),
    text: async () => '',
  };
}

describe('default node-fetch integration', () => {
  afterEach(() => {
    jest.resetModules();
    jest.dontMock('node-fetch');
  });

  it('searchGitHub uses node-fetch when fetchImpl is omitted', async () => {
    const fetchMock = jest.fn(() => Promise.resolve(emptyGithubSearchResponse()));
    jest.resetModules();
    jest.doMock('node-fetch', () => fetchMock);
    const { searchGitHub } = await import('../sources/github-source');
    await searchGitHub('needle', { maxPages: 1, maxRetries: 0 } as SearchOptions);
    expect(fetchMock).toHaveBeenCalled();
    const firstUrl = fetchMock.mock.calls[0][0] as string;
    expect(firstUrl).toContain('/search/code');
    expect(firstUrl).toContain('filename%3ASKILL.md');
  });

  it('searchNpm uses node-fetch when fetchImpl is omitted', async () => {
    const fetchMock = jest.fn(() => Promise.resolve(emptyNpmSearchResponse()));
    jest.resetModules();
    jest.doMock('node-fetch', () => fetchMock);
    const { searchNpm } = await import('../sources/npm-source');
    await searchNpm('pkg');
    expect(fetchMock).toHaveBeenCalled();
    const firstUrl = fetchMock.mock.calls[0][0] as string;
    expect(firstUrl).toContain('registry.npmjs.org');
    expect(firstUrl).toContain('claude-skill');
  });
});
