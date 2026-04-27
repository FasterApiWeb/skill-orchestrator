import { readFile } from 'fs/promises';
import path from 'path';

import type {
  EnvVarOverrides,
  GlobalConfig,
  RegistryConfig,
  ResolvedConfig,
  TelemetryConfig,
  UpdatePolicy,
  WorkspaceConfig,
} from '../models/configuration';
import { globalConfigSchema, workspaceConfigSchema } from '../models/configuration.zod';
import { ValidationError } from '../errors';

function defaultRegistry(): RegistryConfig {
  return {
    url: 'https://registry.skill-orchestrator.dev',
    mirrors: [],
    timeoutMs: 10_000,
    strictSsl: true,
  };
}

function defaultLog(): NonNullable<ResolvedConfig['log']> {
  return {
    level: 'info',
    json: false,
    maxSizeMb: 10,
    maxFiles: 3,
  };
}

function defaultUpdate(): Required<UpdatePolicy> {
  return {
    enabled: true,
    intervalHours: 24,
    autoInstall: false,
    autoInstallRange: 'patch',
  };
}

function defaultTelemetry(): Required<TelemetryConfig> {
  return {
    enabled: true,
    endpoint: 'https://telemetry.skill-orchestrator.dev/v1/events',
  };
}

function defaultStorage(home: string): ResolvedConfig['storage'] {
  return {
    skillsDir: path.join(home, '.skill-orchestrator', 'skills'),
    dataDir: path.join(home, '.skill-orchestrator'),
    cacheDir: path.join(home, '.skill-orchestrator', 'cache'),
    logsDir: path.join(home, '.skill-orchestrator', 'logs'),
  };
}

function parseBool(v: string | undefined): boolean | undefined {
  if (v === undefined) return undefined;
  return v === '1' || v.toLowerCase() === 'true' || v.toLowerCase() === 'yes';
}

function applyEnv(
  global: GlobalConfig,
  env: NodeJS.ProcessEnv & Partial<EnvVarOverrides>,
): GlobalConfig {
  const next = { ...global };
  next.registry = { ...defaultRegistry(), ...next.registry };
  if (env.SKILL_ORCHESTRATOR_REGISTRY_URL) next.registry.url = env.SKILL_ORCHESTRATOR_REGISTRY_URL;
  if (env.SKILL_ORCHESTRATOR_AUTH_TOKEN)
    next.registry.authToken = env.SKILL_ORCHESTRATOR_AUTH_TOKEN;
  if (env.SKILL_ORCHESTRATOR_TIMEOUT_MS) {
    const n = Number(env.SKILL_ORCHESTRATOR_TIMEOUT_MS);
    if (!Number.isNaN(n)) next.registry.timeoutMs = n;
  }
  next.log = { ...defaultLog(), ...next.log };
  if (env.SKILL_ORCHESTRATOR_LOG_LEVEL) next.log.level = env.SKILL_ORCHESTRATOR_LOG_LEVEL;
  const logJson = parseBool(env.SKILL_ORCHESTRATOR_LOG_JSON);
  if (logJson !== undefined) next.log.json = logJson;
  next.telemetry = { ...defaultTelemetry(), ...next.telemetry };
  const tel = parseBool(env.SKILL_ORCHESTRATOR_TELEMETRY_ENABLED);
  if (tel !== undefined) next.telemetry.enabled = tel;
  next.storage = {
    ...defaultStorage(process.env.HOME ?? process.env.USERPROFILE ?? '.'),
    ...next.storage,
  };
  if (env.SKILL_ORCHESTRATOR_SKILLS_DIR) next.storage.skillsDir = env.SKILL_ORCHESTRATOR_SKILLS_DIR;
  if (env.SKILL_ORCHESTRATOR_DATA_DIR) next.storage.dataDir = env.SKILL_ORCHESTRATOR_DATA_DIR;
  if (env.SKILL_ORCHESTRATOR_CACHE_DIR) next.storage.cacheDir = env.SKILL_ORCHESTRATOR_CACHE_DIR;
  if (env.SKILL_ORCHESTRATOR_MAX_CONCURRENCY) {
    const n = Number(env.SKILL_ORCHESTRATOR_MAX_CONCURRENCY);
    if (!Number.isNaN(n)) next.maxConcurrency = n;
  }
  next.proxy = next.proxy ?? undefined;
  if (env.SKILL_ORCHESTRATOR_PROXY_URL) {
    next.proxy = { ...(next.proxy ?? {}), url: env.SKILL_ORCHESTRATOR_PROXY_URL };
  }
  if (env.SKILL_ORCHESTRATOR_NO_PROXY) {
    next.proxy = { ...(next.proxy ?? { url: '' }), noProxy: env.SKILL_ORCHESTRATOR_NO_PROXY };
  }
  next.update = { ...defaultUpdate(), ...next.update };
  const upd = parseBool(env.SKILL_ORCHESTRATOR_UPDATE_ENABLED);
  if (upd !== undefined) next.update.enabled = upd;
  return next;
}

function resolveMerged(global: GlobalConfig, workspace: WorkspaceConfig | null): ResolvedConfig {
  const g = applyEnv(global, process.env);
  const registry = { ...defaultRegistry(), ...g.registry };
  const log = { ...defaultLog(), ...g.log };
  const update = { ...defaultUpdate(), ...g.update };
  const telemetry = { ...defaultTelemetry(), ...g.telemetry };
  const storage = {
    ...defaultStorage(process.env.HOME ?? process.env.USERPROFILE ?? '.'),
    ...g.storage,
  };
  let maxConcurrency = g.maxConcurrency ?? 4;
  if (workspace?.logLevel && log.level === 'silent') {
    log.level = workspace.logLevel;
  }
  if (g.maxConcurrency !== undefined) maxConcurrency = g.maxConcurrency;
  return {
    registry,
    log,
    update,
    telemetry,
    proxy: g.proxy?.url ? g.proxy : null,
    storage,
    disabledSkills: g.disabledSkills ?? [],
    maxConcurrency,
    workspace,
  };
}

export async function loadGlobalConfigFile(filePath: string): Promise<GlobalConfig> {
  const raw = await readFile(filePath, 'utf8');
  const json: unknown = JSON.parse(raw);
  const parsed = globalConfigSchema.safeParse(json);
  if (!parsed.success) {
    throw new ValidationError('Invalid global configuration', { issues: parsed.error.flatten() });
  }
  return parsed.data as GlobalConfig;
}

export async function loadWorkspaceConfigFile(filePath: string): Promise<WorkspaceConfig> {
  const raw = await readFile(filePath, 'utf8');
  const json: unknown = JSON.parse(raw);
  const parsed = workspaceConfigSchema.safeParse(json);
  if (!parsed.success) {
    throw new ValidationError('Invalid workspace configuration', {
      issues: parsed.error.flatten(),
    });
  }
  return parsed.data as WorkspaceConfig;
}

export function resolveConfig(
  global: GlobalConfig,
  workspace: WorkspaceConfig | null,
): ResolvedConfig {
  return resolveMerged(global, workspace);
}

export function defaultResolvedConfig(): ResolvedConfig {
  return resolveMerged({}, null);
}
