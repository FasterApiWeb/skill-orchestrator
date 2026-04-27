import fs from 'fs';
import os from 'os';
import path from 'path';

import type { RemoteSearchResult } from '../models/remote-registry';
import { FileCache } from './cache';

describe('FileCache', () => {
  it('writes and reads envelopes', async () => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'so-cache-'));
    const cache = new FileCache({ rootDir: root });
    const payload: RemoteSearchResult = {
      query: 'x',
      items: [],
      totalCount: 0,
      page: 1,
      pageSize: 10,
      generatedAt: new Date().toISOString(),
      registryUrl: 'r',
    };
    await cache.write(
      {
        cacheVersion: 1,
        type: 'search',
        data: payload,
        cachedAt: new Date().toISOString(),
        expiresAt: new Date().toISOString(),
        etag: null,
      },
      'search',
      'x',
    );
    const read = await cache.read<RemoteSearchResult>('search', 'x');
    expect(read?.data.query).toBe('x');
  });
});
