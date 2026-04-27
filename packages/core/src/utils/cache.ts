import { createHash } from 'crypto';
import { mkdir, readFile, unlink, writeFile } from 'fs/promises';
import path from 'path';

import type { CacheEnvelope } from '../models/remote-registry';

function sha256(input: string): string {
  return createHash('sha256').update(input).digest('hex');
}

export interface FileCacheOptions {
  rootDir: string;
}

/**
 * Namespaced JSON cache on disk with TTL semantics aligned to {@link ../models/remote-registry.CACHE_TTL_MS}.
 */
export class FileCache {
  constructor(private readonly opts: FileCacheOptions) {}

  private resolve(kind: 'search' | 'metadata' | 'index', key: string): string {
    const safe = kind === 'search' ? sha256(key) : key.replace(/[^a-zA-Z0-9._-]/g, '_');
    return path.join(this.opts.rootDir, kind, `${safe}.json`);
  }

  async ensureDirs(): Promise<void> {
    await mkdir(path.join(this.opts.rootDir, 'search'), { recursive: true });
    await mkdir(path.join(this.opts.rootDir, 'metadata'), { recursive: true });
    await mkdir(path.join(this.opts.rootDir, 'index'), { recursive: true });
  }

  async read<T>(kind: 'search' | 'metadata' | 'index', key: string): Promise<CacheEnvelope<T> | null> {
    const file = this.resolve(kind, key);
    try {
      const raw = await readFile(file, 'utf8');
      return JSON.parse(raw) as CacheEnvelope<T>;
    } catch {
      return null;
    }
  }

  async write<T>(envelope: CacheEnvelope<T>, kind: 'search' | 'metadata' | 'index', key: string): Promise<void> {
    await this.ensureDirs();
    const file = this.resolve(kind, key);
    await writeFile(file, JSON.stringify(envelope), 'utf8');
  }

  async invalidate(kind: 'search' | 'metadata' | 'index', key: string): Promise<void> {
    const file = this.resolve(kind, key);
    try {
      await unlink(file);
    } catch {
      /* ignore */
    }
  }
}
