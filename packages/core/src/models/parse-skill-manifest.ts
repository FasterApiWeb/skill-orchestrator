import { ValidationError } from '../errors';
import type { SkillManifest } from './skill-manifest';
import { skillManifestSchema } from './skill-manifest.zod';

/** Parses and validates external skill.json payloads. */
export function parseSkillManifestJson(input: unknown): SkillManifest {
  const parsed = skillManifestSchema.safeParse(input);
  if (!parsed.success) {
    throw new ValidationError('Invalid skill manifest', { issues: parsed.error.flatten() });
  }
  return parsed.data as SkillManifest;
}
