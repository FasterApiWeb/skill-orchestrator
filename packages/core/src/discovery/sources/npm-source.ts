import fetch from 'node-fetch';

import type { HttpFetch, SkillSearchResult } from '../models';

const REGISTRY_SEARCH = 'https://registry.npmjs.org/-/v1/search';
const REQUEST_TIMEOUT_MS = 20_000;

function wrapNodeFetch(): HttpFetch {
  return async (url, init) => {
    const res = await fetch(url, {
      headers: init?.headers,
      signal: init?.signal,
    });
    return {
      ok: res.ok,
      status: res.status,
      statusText: res.statusText,
      headers: { get: (n: string) => res.headers.get(n) },
      json: async () => res.json() as Promise<unknown>,
      text: async () => res.text(),
    };
  };
}

interface NpmSearchPackage {
  name: string;
  description?: string;
  version?: string;
  keywords?: string[];
  date?: string;
  links?: { npm?: string; repository?: string; homepage?: string };
  publisher?: { username?: string };
}

interface NpmSearchObject {
  package: NpmSearchPackage;
  score?: { final?: number };
}

interface NpmSearchResponse {
  objects?: NpmSearchObject[];
  total?: number;
}

interface NpmPackument {
  name?: string;
  description?: string;
  license?: string;
  author?: { name?: string } | string;
  keywords?: string[];
  'dist-tags'?: { latest?: string };
  versions?: Record<
    string,
    {
      description?: string;
      license?: string;
      keywords?: string[];
      engines?: Record<string, string>;
      repository?: { url?: string } | string;
      homepage?: string;
    }
  >;
  time?: Record<string, string>;
}

function hasSkillKeyword(pkg: NpmSearchPackage): boolean {
  const kw = (pkg.keywords ?? []).map((k) => k.toLowerCase());
  return kw.some((k) => k === 'skill' || k === 'claude-skill' || k.includes('claude-skill'));
}

function extractCompatibilityFromEngines(engines?: Record<string, string>): string[] {
  if (!engines) return [];
  return Object.entries(engines).map(([k, v]) => `${k}>=${v}`);
}

/**
 * Searches the public npm registry (`GET /-/v1/search?text=...`) with
 * `claude-skill` plus the user query, filters to packages whose keywords include
 * `skill` or `claude-skill` (substring match allowed), then loads each packument
 * (`GET /{name}`) for description, license, engines → compatibility, and author.
 *
 * @param query - Free-text query appended after `claude-skill` in the `text` parameter.
 * @param fetchImpl - Optional HTTP client (defaults to `node-fetch` wrapper).
 * @throws Error When the search HTTP response is not ok or JSON is malformed.
 */
export async function searchNpm(
  query: string,
  fetchImpl?: HttpFetch,
): Promise<SkillSearchResult[]> {
  const q = query.trim();
  if (!q) return [];

  const http = fetchImpl ?? wrapNodeFetch();
  const text = encodeURIComponent(`claude-skill ${q}`);
  const searchUrl = `${REGISTRY_SEARCH}?text=${text}&size=50`;

  const ac = new AbortController();
  const timer = setTimeout(() => ac.abort(), REQUEST_TIMEOUT_MS);
  let searchRes: Awaited<ReturnType<HttpFetch>>;
  try {
    searchRes = await http(searchUrl, {
      headers: { Accept: 'application/json' },
      signal: ac.signal,
    });
  } finally {
    clearTimeout(timer);
  }

  if (!searchRes.ok) {
    throw new Error(`npm search failed: HTTP ${searchRes.status}`);
  }

  let body: NpmSearchResponse;
  try {
    body = (await searchRes.json()) as NpmSearchResponse;
  } catch {
    throw new Error('npm search returned malformed JSON');
  }

  const objects = (body.objects ?? []).filter((o) => hasSkillKeyword(o.package));
  const results: SkillSearchResult[] = [];

  for (const obj of objects) {
    const pkg = obj.package;
    const popularityStars = Math.min(1_000_000, Math.round((obj.score?.final ?? 0) * 10_000));

    const packUrl = `https://registry.npmjs.org/${encodeURIComponent(pkg.name).replace(/%40/g, '@')}`;
    const ac2 = new AbortController();
    const t2 = setTimeout(() => ac2.abort(), REQUEST_TIMEOUT_MS);
    let packRes: Awaited<ReturnType<HttpFetch>>;
    try {
      packRes = await http(packUrl, {
        headers: { Accept: 'application/json' },
        signal: ac2.signal,
      });
    } finally {
      clearTimeout(t2);
    }
    if (!packRes.ok) continue;

    let pack: NpmPackument;
    try {
      pack = (await packRes.json()) as NpmPackument;
    } catch {
      continue;
    }

    const latest = pack['dist-tags']?.latest;
    const ver = latest && pack.versions?.[latest] ? pack.versions[latest] : undefined;
    const description = ver?.description ?? pack.description ?? pkg.description ?? pkg.name;
    const license = (typeof ver?.license === 'string' ? ver.license : pack.license) ?? 'UNLICENSED';
    let authorName = pkg.publisher?.username ?? 'unknown';
    if (
      typeof pack.author === 'object' &&
      pack.author !== null &&
      'name' in pack.author &&
      pack.author.name
    ) {
      authorName = pack.author.name;
    } else if (typeof pack.author === 'string') {
      authorName = pack.author;
    }

    const updatedAt = (latest && pack.time?.[latest]) || pkg.date || new Date().toISOString();

    const compatibility = extractCompatibilityFromEngines(ver?.engines);
    const installCmd = `npm install -g ${pkg.name}`;

    results.push({
      name: pack.name ?? pkg.name,
      description: description.slice(0, 500),
      source: 'npm',
      url: pkg.links?.npm ?? `https://www.npmjs.com/package/${pkg.name}`,
      stars: popularityStars,
      updatedAt,
      installCmd,
      compatibility,
      author: authorName,
      license: String(license),
    });
  }

  return results;
}
