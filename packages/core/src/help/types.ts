import type { SkillDiscovery } from '../discovery/skill-discovery';
import type { SkillManifest } from '../models/skill-manifest';

/** Semantic shape of help output (before terminal/md/json wrapping). */
export type HelpContentFormat = 'text' | 'table' | 'json';

export interface HelpResponse {
  content: string;
  format: HelpContentFormat;
}

export type HelpOutputTarget = 'terminal' | 'markdown' | 'json';

export interface HelpInstalledSkill {
  name: string;
  description: string;
  status: string;
  triggers: string[];
  platforms: string[];
  manifest?: SkillManifest;
  /** Skills that chain well after this one (static hints) */
  chainsWith?: string[];
  estimatedTimeMinutes?: number;
  troubleshooting?: string[];
  examplePrompt?: string;
}

export interface HelpPlatformRow {
  id: string;
  label: string;
  supported: boolean;
  notes?: string;
}

export interface HelpBenchmarkStats {
  p50DiscoveryMs: number;
  p95InstallMs: number;
  searchesLast24h: number;
  avgChainDepth: number;
}

/**
 * Injected dependencies for richer /help output.
 */
export interface HelpContext {
  installed?: HelpInstalledSkill[];
  platforms?: HelpPlatformRow[];
  discovery?: Pick<SkillDiscovery, 'search'>;
  benchmark?: Partial<HelpBenchmarkStats>;
}
