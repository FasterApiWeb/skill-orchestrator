import { DependencyError } from '../errors';
import type { SkillManifest } from '../models/skill-manifest';
import { SkillResolver } from './skill-resolver';

const base: SkillManifest = {
  name: 'root',
  version: '1.0.0',
  description: 'Root skill for resolver testing purposes here.',
  author: { name: 't' },
  license: 'MIT',
  category: 'utility',
  dependencies: [{ name: 'child', version: '^1.0.0' }],
};

describe('SkillResolver', () => {
  it('plans missing dependencies', () => {
    const resolver = new SkillResolver();
    const plan = resolver.plan(base, new Map());
    expect(plan.missing[0]?.name).toBe('child');
  });

  it('assertCompatible throws on mismatch', () => {
    const resolver = new SkillResolver();
    expect(() => resolver.assertCompatible(base, new Map([['child', '0.1.0']]))).toThrow(DependencyError);
  });

  it('assertCompatible passes when semver satisfies', () => {
    const resolver = new SkillResolver();
    expect(() => resolver.assertCompatible(base, new Map([['child', '1.2.3']]))).not.toThrow();
  });
});
