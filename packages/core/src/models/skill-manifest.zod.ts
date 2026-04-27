import { z } from 'zod';

const semverPattern = /^\d+\.\d+\.\d+(?:-[\w.]+)?(?:\+[\w.]+)?$/;
const namePattern = /^(?!-)[a-z0-9-]{1,214}(?<!-)$/;

const authorSchema = z
  .object({
    name: z.string().min(1).max(100),
    email: z.string().email().optional(),
    url: z.string().url().regex(/^https:\/\//).optional(),
  })
  .strict();

const compatibilityEntrySchema = z
  .object({
    platform: z.enum(['darwin', 'linux', 'win32', 'android', 'ios', 'web']).optional(),
    minVersion: z.string().min(1).optional(),
    shell: z.enum(['bash', 'zsh', 'fish', 'powershell', 'cmd']).optional(),
    node: z.string().min(1).optional(),
    python: z.string().min(1).optional(),
  })
  .strict()
  .refine((v) => v.platform !== undefined || v.shell !== undefined || v.node !== undefined || v.python !== undefined, {
    message: 'compatibility entry must specify at least one constraint',
  });

const dependencySchema = z
  .object({
    name: z.string().min(1),
    version: z.string().min(1),
    registry: z.string().min(1).optional(),
    optional: z.boolean().optional(),
  })
  .strict();

const triggerSchema = z
  .object({
    command: z.string().optional(),
    fileTypes: z.array(z.string().min(1)).optional(),
    keywords: z.array(z.string()).max(20).optional(),
    schedule: z.string().optional(),
    events: z.array(z.string()).optional(),
  })
  .strict()
  .refine(
    (t) =>
      t.command !== undefined ||
      (t.fileTypes?.length ?? 0) > 0 ||
      (t.keywords?.length ?? 0) > 0 ||
      t.schedule !== undefined ||
      (t.events?.length ?? 0) > 0,
    { message: 'trigger must set at least one field' },
  );

const permissionSchema = z
  .object({
    scope: z.string().regex(/^[a-z][a-z0-9-]*:[a-z][a-z0-9-*]*$/),
    reason: z.string().min(10).max(200),
    required: z.boolean(),
  })
  .strict();

const categoryEnum = z.enum([
  'productivity',
  'developer-tools',
  'data',
  'ai',
  'media',
  'security',
  'communication',
  'finance',
  'health',
  'utility',
  'game',
  'education',
]);

/** Zod schema mirroring {@link ./skill-manifest.SkillManifest}. */
export const skillManifestSchema = z
  .object({
    name: z.string().regex(namePattern),
    version: z
      .string()
      .regex(semverPattern)
      .refine((v) => v !== '0.0.0', { message: 'version cannot be 0.0.0' }),
    description: z.string().min(10).max(280),
    author: authorSchema,
    license: z.string().min(1),
    category: z.union([categoryEnum, z.string().min(1)]),
    engineVersion: z.string().min(1).optional(),
    compatibility: z.array(compatibilityEntrySchema).max(8).optional(),
    dependencies: z.array(dependencySchema).max(50).optional(),
    triggers: z.array(triggerSchema).max(10).optional(),
    permissions: z.array(permissionSchema).max(20).optional(),
    homepage: z.string().url().optional(),
    repository: z.string().url().optional(),
    tags: z.array(z.string().min(1).max(30)).max(20).optional(),
    private: z.boolean().optional(),
    main: z.string().min(1).optional(),
    scripts: z.record(z.string()).optional(),
  })
  .strict()
  .superRefine((data, ctx) => {
    if (data.description.trim() === data.name) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'description must not equal name', path: ['description'] });
    }
    const deps = data.dependencies ?? [];
    const names = new Set<string>();
    deps.forEach((d, i) => {
      if (names.has(d.name)) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, message: `duplicate dependency: ${d.name}`, path: ['dependencies', i] });
      }
      names.add(d.name);
    });
    const perms = data.permissions ?? [];
    const scopes = new Set<string>();
    perms.forEach((p, i) => {
      if (scopes.has(p.scope)) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, message: `duplicate permission scope: ${p.scope}`, path: ['permissions', i] });
      }
      scopes.add(p.scope);
    });
  });

export type SkillManifestParsed = z.infer<typeof skillManifestSchema>;
