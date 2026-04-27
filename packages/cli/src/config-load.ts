import {
  defaultResolvedConfig,
  loadGlobalConfigFile,
  resolveConfig,
} from '@skill-orchestrator/core';
import type { ResolvedConfig } from '@skill-orchestrator/core';

export async function loadCliConfig(configPath?: string): Promise<ResolvedConfig> {
  if (!configPath?.trim()) {
    return defaultResolvedConfig();
  }
  const global = await loadGlobalConfigFile(configPath.trim());
  return resolveConfig(global, null);
}
