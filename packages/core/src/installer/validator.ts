import type { ValidationResult } from './installer-types';
import type { InstallerDeps } from './installer-deps';
import { defaultInstallerDeps } from './installer-deps';

const MAX_TOTAL_BYTES = 5 * 1024 * 1024;
const FRONTMATTER = /^---\r?\n([\s\S]*?)\r?\n---\r?\n/;

const SUSPICIOUS_PATTERNS: { label: string; re: RegExp }[] = [
  { label: 'eval()', re: /\beval\s*\(/ },
  { label: 'exec()', re: /\bexec\s*\(/ },
  { label: 'fetch()', re: /\bfetch\s*\(/ },
  { label: 'child_process', re: /child_process/ },
  { label: 'new Function', re: /\bnew\s+Function\s*\(/ },
];

const BINARY_EXTENSIONS = new Set([
  '.png',
  '.jpg',
  '.jpeg',
  '.gif',
  '.webp',
  '.ico',
  '.pdf',
  '.zip',
  '.gz',
  '.tar',
  '.wasm',
  '.so',
  '.dylib',
  '.dll',
  '.exe',
  '.bin',
]);

async function walkSizeAndCollect(
  deps: InstallerDeps,
  dir: string,
  relBase: string,
  files: { rel: string; abs: string }[],
  sizeAcc: { n: number },
): Promise<void> {
  const entries = await deps.fs.promises.readdir(dir, { withFileTypes: true });
  for (const e of entries) {
    const abs = deps.path.join(dir, e.name);
    const rel = deps.path.join(relBase, e.name);
    if (e.isDirectory()) {
      await walkSizeAndCollect(deps, abs, rel, files, sizeAcc);
    } else if (e.isFile()) {
      const st = await deps.fs.promises.stat(abs);
      // eslint-disable-next-line no-param-reassign -- accumulator threaded through recursion
      sizeAcc.n += st.size;
      files.push({ rel, abs });
    }
  }
}

function hasSuspiciousContent(text: string): string[] {
  const flags: string[] = [];
  for (const { label, re } of SUSPICIOUS_PATTERNS) {
    if (re.test(text)) flags.push(label);
  }
  return flags;
}

async function mightBeBinary(deps: InstallerDeps, abs: string): Promise<boolean> {
  const buf = Buffer.allocUnsafe(8192);
  const fh = await deps.fs.promises.open(abs, 'r');
  try {
    const { bytesRead } = await fh.read(buf, 0, 8192, 0);
    const slice = buf.subarray(0, bytesRead);
    if (slice.includes(0)) return true;
  } finally {
    await fh.close();
  }
  return false;
}

/**
 * Validates a skill package on disk: layout, size budget, frontmatter, and coarse security heuristics.
 *
 * @param packagePath - Root directory (expects `SKILL.md`).
 * @param deps - Optional injected filesystem.
 */
export async function validateSkillPackage(
  packagePath: string,
  deps: InstallerDeps = defaultInstallerDeps(),
): Promise<ValidationResult> {
  const warnings: string[] = [];
  const errors: string[] = [];
  const securityFlags: string[] = [];
  const root = deps.path.resolve(packagePath);

  const skillMd = deps.path.join(root, 'SKILL.md');
  try {
    await deps.fs.promises.access(skillMd);
  } catch {
    errors.push('SKILL.md is missing');
    return { valid: false, warnings, errors, securityFlags };
  }

  let skillText: string;
  try {
    skillText = await deps.fs.promises.readFile(skillMd, 'utf8');
  } catch (e) {
    errors.push(`Cannot read SKILL.md: ${e instanceof Error ? e.message : String(e)}`);
    return { valid: false, warnings, errors, securityFlags };
  }

  if (!FRONTMATTER.test(skillText)) {
    warnings.push('SKILL.md has no YAML frontmatter block (--- ... ---)');
  }

  const files: { rel: string; abs: string }[] = [];
  const sizeAcc = { n: 0 };
  try {
    await walkSizeAndCollect(deps, root, '', files, sizeAcc);
  } catch (e) {
    errors.push(`Cannot traverse package: ${e instanceof Error ? e.message : String(e)}`);
    return { valid: false, warnings, errors, securityFlags };
  }

  if (sizeAcc.n > MAX_TOTAL_BYTES) {
    errors.push(`Package size ${sizeAcc.n} bytes exceeds limit ${MAX_TOTAL_BYTES}`);
  }

  for (const { rel, abs } of files) {
    const lower = rel.toLowerCase();
    const ext = deps.path.extname(lower);
    if (BINARY_EXTENSIONS.has(ext)) {
      errors.push(`Binary-like extension not allowed in package: ${rel}`);
    }
    if (
      ext === '.md' ||
      ext === '.json' ||
      ext === '.txt' ||
      ext === '.yaml' ||
      ext === '.yml' ||
      ext === ''
    ) {
      /* text-ish */
    } else if (!BINARY_EXTENSIONS.has(ext) && ext !== '.toml') {
      warnings.push(`Unusual extension in package: ${rel}`);
    }
    try {
      if (await mightBeBinary(deps, abs)) {
        errors.push(`Binary content detected: ${rel}`);
      }
    } catch {
      warnings.push(`Could not probe file for binary content: ${rel}`);
    }
  }

  securityFlags.push(...hasSuspiciousContent(skillText));

  for (const { rel, abs } of files) {
    if (!/\.(md|json|txt|yaml|yml|toml)$/i.test(rel) && !rel.endsWith('LICENSE')) continue;
    try {
      const t = await deps.fs.promises.readFile(abs, 'utf8');
      securityFlags.push(...hasSuspiciousContent(t));
    } catch {
      /* skip unreadable */
    }
  }

  const valid = errors.length === 0;
  return { valid, warnings, errors, securityFlags: [...new Set(securityFlags)] };
}
