import fs from 'fs/promises';
import path from 'path';

export async function readCliPackageVersion(): Promise<string> {
  const candidates = [path.join(__dirname, '..', 'package.json')];
  for (const c of candidates) {
    try {
      const raw = await fs.readFile(c, 'utf8');
      const j = JSON.parse(raw) as { version?: string };
      if (j.version) return j.version;
    } catch {
      /* continue */
    }
  }
  return '0.0.0-unknown';
}
