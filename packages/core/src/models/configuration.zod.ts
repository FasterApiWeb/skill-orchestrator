import { z } from 'zod';

const logLevelSchema = z.enum(['silent', 'error', 'warn', 'info', 'debug', 'trace']);

const registrySchema = z
  .object({
    url: z.string().url().optional(),
    mirrors: z.array(z.string().url()).max(3).optional(),
    authToken: z.string().optional(),
    timeoutMs: z.number().int().min(1000).max(60000).optional(),
    strictSsl: z.boolean().optional(),
  })
  .strict();

const proxySchema = z
  .object({
    url: z.string().url(),
    noProxy: z.string().optional(),
    strictSsl: z.boolean().optional(),
  })
  .strict();

const storageSchema = z
  .object({
    skillsDir: z.string().min(1).optional(),
    dataDir: z.string().min(1).optional(),
    cacheDir: z.string().min(1).optional(),
    logsDir: z.string().min(1).optional(),
  })
  .strict();

const updateSchema = z
  .object({
    enabled: z.boolean().optional(),
    intervalHours: z.number().int().min(1).max(720).optional(),
    autoInstall: z.boolean().optional(),
    autoInstallRange: z.union([z.literal('patch'), z.literal('minor'), z.string().min(1)]).optional(),
  })
  .strict();

const telemetrySchema = z
  .object({
    enabled: z.boolean().optional(),
    endpoint: z.string().url().optional(),
  })
  .strict();

const logSchema = z
  .object({
    level: logLevelSchema.optional(),
    json: z.boolean().optional(),
    maxSizeMb: z.number().positive().optional(),
    maxFiles: z.number().int().positive().optional(),
  })
  .strict();

/** Zod schema for ~/.skill-orchestrator/config.json */
export const globalConfigSchema = z
  .object({
    configVersion: z.literal(1).optional(),
    registry: registrySchema.optional(),
    log: logSchema.optional(),
    update: updateSchema.optional(),
    telemetry: telemetrySchema.optional(),
    proxy: proxySchema.optional(),
    storage: storageSchema.optional(),
    disabledSkills: z.array(z.string().min(1)).optional(),
    maxConcurrency: z.number().int().min(1).max(32).optional(),
  })
  .strict();

const triggerOverrideSchema = z
  .object({
    command: z.string().optional(),
    fileTypes: z.array(z.string()).optional(),
    keywords: z.array(z.string()).max(20).optional(),
    schedule: z.string().optional(),
    events: z.array(z.string()).optional(),
  })
  .strict();

/** Zod schema for per-workspace .skill-orchestrator.json */
export const workspaceConfigSchema = z
  .object({
    skills: z.array(z.string().min(1)).optional(),
    disabled: z.array(z.string().min(1)).optional(),
    env: z.record(z.string()).optional(),
    triggers: z.record(z.string().min(1), triggerOverrideSchema).optional(),
    logLevel: logLevelSchema.optional(),
  })
  .strict();
