import { SkillNotFoundError } from '../errors';

export interface ChainDefinition {
  /** Skill names in execution order. */
  skills: string[];
}

/**
 * Validates multi-skill chains against the set of installed skill names.
 */
export class SkillChainer {
  constructor(private readonly installedNames: Set<string>) {}

  validate(def: ChainDefinition): void {
    def.skills.forEach((name) => {
      if (!this.installedNames.has(name)) {
        throw new SkillNotFoundError(`Skill not installed: ${name}`, { name });
      }
    });
  }

  /** Returns a topologically safe order (list order preserved). */
  plan(def: ChainDefinition): string[] {
    this.validate(def);
    return [...def.skills];
  }
}
