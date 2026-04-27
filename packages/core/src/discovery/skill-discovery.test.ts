import type { RemoteSkillEntry } from '../models/remote-registry';
import { LocalDiscoverySource } from './sources/local-source';
import { SkillDiscovery } from './skill-discovery';

describe('SkillDiscovery', () => {
  it('ranks and dedupes', async () => {
    const items: RemoteSkillEntry[] = [
      {
        name: 'alpha',
        latestVersion: '1.0.0',
        description: 'alpha skill',
        category: 'utility',
        author: 'a',
        downloadCount: 100,
        rating: null,
        ratingCount: 0,
        publishedAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        tags: [],
        deprecated: false,
        packageChecksum: 'x',
        downloadUrl: 'https://example.com/a',
        homepage: null,
      },
      {
        name: 'alpha',
        latestVersion: '1.0.0',
        description: 'dup',
        category: 'utility',
        author: 'a',
        downloadCount: 1,
        rating: null,
        ratingCount: 0,
        publishedAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        tags: [],
        deprecated: false,
        packageChecksum: 'y',
        downloadUrl: 'https://example.com/b',
        homepage: null,
      },
    ];
    const discovery = new SkillDiscovery({
      sources: [new LocalDiscoverySource(items)],
      registryUrl: 'https://registry.example.com',
    });
    const res = await discovery.search('alpha', 5);
    expect(res.items).toHaveLength(1);
  });
});
