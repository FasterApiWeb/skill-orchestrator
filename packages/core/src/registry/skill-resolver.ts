import semver from 'semver';

import { DependencyError } from '../errors';
import type { Dependency, SkillManifest } from '../models/skill-manifest';

export interface ResolvePlan {
  /** Dependency names in safe application order (dependencies before dependents). */
  order: string[];
  /** Required dependencies that are not present in the local map. */
  missing: Dependency[];
}

/**
 * Resolves manifest dependencies against locally known versions and computes an install order.
 */
export class SkillResolver {
  plan(manifest: SkillManifest, knownVersions: Map<string, string>): ResolvePlan {
    const deps = manifest.dependencies ?? [];
    const missing = deps.filter((d) => !knownVersions.has(d.name) && !d.optional);
    const depNames = deps.map((d) => d.name);
    const order = [...new Set([...depNames, manifest.name])];
    return { missing, order };
  }

  assertCompatible(manifest: SkillManifest, knownVersions: Map<string, string>): void {
    (manifest.dependencies ?? []).forEach((d) => {
      const installed = knownVersions.get(d.name);
      if (!installed) {
        if (!d.optional) {
          throw new DependencyError(`Missing dependency: ${d.name}`, { dependency: d.name });
        }
        return;
      }
      if (!semver.satisfies(installed, d.version, { includePrerelease: true })) {
        throw new DependencyError(
          `Installed version of ${d.name} (${installed}) does not satisfy range ${d.version}`,
          { dependency: d.name, installed, range: d.version },
        );
      }
    });
  }
}
