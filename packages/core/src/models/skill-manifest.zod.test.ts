import { ValidationError } from '../errors';
import { parseSkillManifestJson } from './parse-skill-manifest';
import { skillManifestSchema } from './skill-manifest.zod';

const valid = {
  name: 'demo-skill',
  version: '1.0.0',
  description: 'A demo skill for unit testing the orchestrator core.',
  author: { name: 'Tester' },
  license: 'Apache-2.0',
  category: 'utility',
};

describe('skillManifestSchema', () => {
  it('accepts a minimal valid manifest', () => {
    expect(skillManifestSchema.safeParse(valid).success).toBe(true);
  });

  it('rejects 0.0.0 versions', () => {
    const r = skillManifestSchema.safeParse({ ...valid, version: '0.0.0' });
    expect(r.success).toBe(false);
  });

  it('rejects description equal to name', () => {
    const r2 = skillManifestSchema.safeParse({
      ...valid,
      description: 'demo-skill',
    });
    expect(r2.success).toBe(false);
  });

  it('parseSkillManifestJson throws ValidationError', () => {
    expect(() => parseSkillManifestJson({})).toThrow(ValidationError);
  });
});
