import { z } from 'zod';

export const remoteSkillEntrySchema = z
  .object({
    name: z.string().min(1),
    latestVersion: z.string().min(1),
    description: z.string(),
    category: z.string(),
    author: z.string(),
    downloadCount: z.number().int().nonnegative(),
    rating: z.number().min(0).max(5).nullable(),
    ratingCount: z.number().int().nonnegative(),
    publishedAt: z.string().min(1),
    updatedAt: z.string().min(1),
    tags: z.array(z.string()),
    deprecated: z.boolean(),
    packageChecksum: z.string().min(1),
    downloadUrl: z.string().url(),
    homepage: z.string().url().nullable(),
  })
  .strict();

export const remoteSearchResultSchema = z
  .object({
    query: z.string(),
    items: z.array(remoteSkillEntrySchema),
    totalCount: z.number().int().nonnegative(),
    page: z.number().int().positive(),
    pageSize: z.number().int().nonnegative(),
    generatedAt: z.string().min(1),
    registryUrl: z.string().min(1),
  })
  .strict();

export const cachedSkillMetadataSchema = z
  .object({
    skill: remoteSkillEntrySchema,
    versions: z.array(z.string().min(1)),
    manifest: z.record(z.unknown()),
    changelog: z.record(z.string()),
    readme: z.string().nullable(),
    media: z.array(z.string().url()),
    cachedAt: z.string().min(1),
    expiresAt: z.string().min(1),
  })
  .strict();

export const cacheEnvelopeSchema = <T extends z.ZodTypeAny>(inner: T): z.ZodTypeAny =>
  z
    .object({
      cacheVersion: z.literal(1),
      type: z.enum(['search', 'metadata']),
      data: inner,
      cachedAt: z.string().min(1),
      expiresAt: z.string().min(1),
      etag: z.string().nullable(),
    })
    .strict();
