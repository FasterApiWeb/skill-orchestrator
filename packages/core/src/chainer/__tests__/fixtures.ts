import type { SkillManifest } from '../../models/skill-manifest';
import type { RemoteSkillEntry } from '../../models/remote-registry';

export function testManifest(name: string, extra?: Partial<SkillManifest>): SkillManifest {
  return {
    name,
    version: '1.0.0',
    description: 'Test skill description long enough for schema.',
    author: { name: 'Tester' },
    license: 'MIT',
    category: 'utility',
    ...extra,
  };
}

export function remoteSkill(name: string, extra?: Partial<RemoteSkillEntry>): RemoteSkillEntry {
  const now = new Date().toISOString();
  return {
    name,
    latestVersion: '1.0.0',
    description: `${name} description`,
    category: 'utility',
    author: 'Tester',
    downloadCount: 10,
    rating: 4,
    ratingCount: 10,
    publishedAt: now,
    updatedAt: now,
    tags: [name.split('-')[0]],
    deprecated: false,
    packageChecksum: 'abc',
    downloadUrl: `https://registry.example/${name}.skill`,
    homepage: null,
    ...extra,
  };
}
