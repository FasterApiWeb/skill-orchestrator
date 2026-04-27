import fetch from 'node-fetch';

import type { HttpFetch, SearchOptions, SkillSearchResult } from '../models';

const DEFAULT_API = 'https://api.github.com';
const DEFAULT_PER_PAGE = 30;
const DEFAULT_MAX_PAGES = 3;
const DEFAULT_MAX_RETRIES = 5;
const DEFAULT_BACKOFF_MS = 1000;
const REQUEST_TIMEOUT_MS = 25_000;

interface GitHubCodeItem {
  name: string;
  path: string;
  sha: string;
  html_url: string;
  repository: {
    full_name: string;
    description: string | null;
    stargazers_count?: number;
    updated_at?: string;
    default_branch?: string;
  };
}

interface GitHubCodeSearchResponse {
  total_count: number;
  incomplete_results: boolean;
  items: GitHubCodeItem[];
}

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

function sleep(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms));
}

function parseRetryAfter(headers: { get(name: string): string | null }): number | null {
  const ra = headers.get('retry-after');
  if (!ra) return null;
  const s = Number(ra);
  return Number.isFinite(s) ? s * 1000 : null;
}

/**
 * Performs HTTP GET with exponential backoff on rate limits and transient errors.
 */
async function getWithRetry(
  url: string,
  headers: Record<string, string>,
  http: HttpFetch,
  maxRetries: number,
  initialBackoff: number,
): Promise<{ status: number; json: () => Promise<unknown>; text: () => Promise<string> }> {
  let attempt = 0;
  let backoff = initialBackoff;
  const maxSpins = Math.max(maxRetries * 6, 12);
  for (let spin = 0; spin < maxSpins; spin += 1) {
    const ac = new AbortController();
    const t = setTimeout(() => ac.abort(), REQUEST_TIMEOUT_MS);
    try {
      const res = await http(url, {
        headers: { ...headers, Accept: 'application/vnd.github+json' },
        signal: ac.signal,
      });
      clearTimeout(t);
      if (
        res.status === 429 ||
        (res.status === 403 && res.headers.get('x-ratelimit-remaining') === '0')
      ) {
        if (attempt >= maxRetries) {
          throw new Error(`GitHub rate limited after ${maxRetries} retries`);
        }
        const wait = parseRetryAfter(res.headers) ?? backoff;
        await sleep(wait);
        attempt += 1;
        backoff = Math.min(backoff * 2, 60_000);
        continue;
      }
      if (res.status >= 500 && res.status < 600 && attempt < maxRetries) {
        await sleep(backoff);
        attempt += 1;
        backoff = Math.min(backoff * 2, 60_000);
        continue;
      }
      return {
        status: res.status,
        json: () => res.json(),
        text: () => res.text(),
      };
    } catch (err) {
      clearTimeout(t);
      if (attempt >= maxRetries) throw err;
      await sleep(backoff);
      attempt += 1;
      backoff = Math.min(backoff * 2, 60_000);
    }
  }
  throw new Error('GitHub request exceeded retry budget');
}

function parseSkillMdMeta(content: string): {
  name?: string;
  description?: string;
  license?: string;
  compatibility?: string[];
} {
  const front = /^---\r?\n([\s\S]*?)\r?\n---\r?\n/.exec(content);
  const meta: { name?: string; description?: string; license?: string; compatibility?: string[] } =
    {};
  const block = front ? front[1] : '';
  const lines = block.split(/\r?\n/);
  for (const line of lines) {
    const m = /^(\w[\w-]*)\s*:\s*(.*)$/.exec(line.trim());
    if (!m) continue;
    const k = m[1].toLowerCase();
    const v = m[2].replace(/^["']|["']$/g, '').trim();
    if (k === 'name') meta.name = v;
    else if (k === 'description') meta.description = v;
    else if (k === 'license') meta.license = v;
    else if (k === 'compatibility' || k === 'platforms') {
      meta.compatibility = v.split(/[,\s]+/).filter(Boolean);
    }
  }
  if (!front) {
    const h1 = /^#\s+(.+)$/m.exec(content);
    if (h1) meta.name = meta.name ?? h1[1].trim();
    const firstPara = content.replace(/^---[\s\S]*?---\s*/m, '').split(/\n\n+/)[0];
    if (firstPara && !meta.description) {
      meta.description = firstPara.replace(/\n/g, ' ').slice(0, 280);
    }
  }
  return meta;
}

/**
 * Fetches raw SKILL.md text from GitHub (contents API or raw fallback).
 */
async function fetchSkillMdContent(
  owner: string,
  repo: string,
  path: string,
  ref: string,
  token: string | undefined,
  http: HttpFetch,
  maxRetries: number,
  backoff: number,
): Promise<string> {
  const headers: Record<string, string> = {
    'User-Agent': 'skill-orchestrator',
    Accept: 'application/vnd.github.raw',
  };
  if (token) headers.Authorization = `Bearer ${token}`;

  const encPath = path
    .split('/')
    .filter(Boolean)
    .map((seg) => encodeURIComponent(seg))
    .join('/');
  const apiUrl = `https://api.github.com/repos/${owner}/${repo}/contents/${encPath}?ref=${encodeURIComponent(ref)}`;
  const res = await getWithRetry(apiUrl, headers, http, maxRetries, backoff);
  if (res.status === 200) {
    const data = (await res.json()) as {
      content?: string;
      encoding?: string;
      download_url?: string | null;
    };
    if (data.encoding === 'base64' && data.content) {
      return Buffer.from(data.content.replace(/\n/g, ''), 'base64').toString('utf8');
    }
    if (data.download_url) {
      const raw = await getWithRetry(
        data.download_url,
        { 'User-Agent': 'skill-orchestrator', Accept: 'text/plain' },
        http,
        maxRetries,
        backoff,
      );
      if (raw.status === 200) return raw.text();
    }
  }
  const rawUrl = `https://raw.githubusercontent.com/${owner}/${repo}/${ref}/${path}`;
  const rawRes = await getWithRetry(
    rawUrl,
    { 'User-Agent': 'skill-orchestrator', Accept: 'text/plain,*/*' },
    http,
    maxRetries,
    backoff,
  );
  if (rawRes.status !== 200) {
    throw new Error(`Failed to load SKILL.md (${rawRes.status})`);
  }
  return rawRes.text();
}

/**
 * Searches GitHub code for `filename:SKILL.md`, hydrates each hit from file content, handles pagination and rate limits.
 *
 * @param query - Free-text query (combined with `filename:SKILL.md` in the GitHub `q` parameter).
 * @param options - Auth token, pagination, HTTP injection, retry tuning.
 * @returns Structured skill rows; partial failures inside a page are skipped with degraded metadata.
 */
export async function searchGitHub(
  query: string,
  options?: SearchOptions,
): Promise<SkillSearchResult[]> {
  const q = query.trim();
  if (!q) return [];

  const apiBase = (options?.githubApiBase ?? DEFAULT_API).replace(/\/$/, '');
  const http = options?.fetchImpl ?? wrapNodeFetch();
  const maxPages = options?.maxPages ?? DEFAULT_MAX_PAGES;
  const perPage = Math.min(options?.perPage ?? DEFAULT_PER_PAGE, 100);
  const maxRetries = options?.maxRetries ?? DEFAULT_MAX_RETRIES;
  const backoff = options?.initialBackoffMs ?? DEFAULT_BACKOFF_MS;
  const token = options?.token ?? process.env.GITHUB_TOKEN;

  const headers: Record<string, string> = { 'User-Agent': 'skill-orchestrator' };
  if (token) headers.Authorization = `Bearer ${token}`;

  const qParam = `${q} filename:SKILL.md`;
  const collected: GitHubCodeItem[] = [];

  for (let page = 1; page <= maxPages; page += 1) {
    const url = `${apiBase}/search/code?q=${encodeURIComponent(qParam)}&per_page=${perPage}&page=${page}`;
    const res = await getWithRetry(url, headers, http, maxRetries, backoff);
    if (res.status === 422) {
      break;
    }
    if (res.status !== 200) {
      if (page === 1) {
        throw new Error(`GitHub code search failed: HTTP ${res.status}`);
      }
      break;
    }
    let body: GitHubCodeSearchResponse;
    try {
      body = (await res.json()) as GitHubCodeSearchResponse;
    } catch {
      break;
    }
    const items = body.items ?? [];
    if (items.length === 0) break;
    collected.push(...items);
    if (items.length < perPage) break;
  }

  const results: SkillSearchResult[] = [];
  const seen = new Set<string>();

  for (const item of collected) {
    const [owner, repo] = item.repository.full_name.split('/');
    const ref = item.repository.default_branch ?? 'main';
    const dedupeKey = `${item.repository.full_name}:${item.path}`;
    if (seen.has(dedupeKey)) continue;
    seen.add(dedupeKey);

    let content = '';
    try {
      content = await fetchSkillMdContent(
        owner,
        repo,
        item.path,
        ref,
        token,
        http,
        maxRetries,
        backoff,
      );
    } catch {
      content = '';
    }
    const meta = parseSkillMdMeta(content);
    const repoDesc = item.repository.description ?? '';
    const name =
      meta.name ??
      item.path
        .split('/')
        .filter((s) => s !== 'SKILL.md')
        .pop()
        ?.replace(/\.md$/i, '') ??
      repo;
    const description = (
      meta.description ||
      repoDesc ||
      `Skill from ${item.repository.full_name}`
    ).slice(0, 500);
    const stars = item.repository.stargazers_count ?? 0;
    const updatedAt = item.repository.updated_at ?? new Date().toISOString();
    const installCmd = `npx skill-orchestrator install ${name.replace(/\s+/g, '-').toLowerCase()} --adapter claude-code`;
    const compatibility = meta.compatibility ?? [];
    const author = owner;
    const license = meta.license ?? 'See repository';

    results.push({
      name,
      description,
      source: 'github',
      url: item.html_url,
      stars,
      updatedAt,
      installCmd,
      compatibility,
      author,
      license,
    });
  }

  return results;
}
