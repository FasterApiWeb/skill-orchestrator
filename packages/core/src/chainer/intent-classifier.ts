import type { TaskIntent, TaskType } from './models';

const TASK_RULES: { type: TaskType; patterns: RegExp[]; keywords: string[] }[] = [
  {
    type: 'coding',
    patterns: [
      /pull request\b/i,
      /\bpr\b/i,
      /\brefactor\b/i,
      /\bunit test\b/i,
      /\btypescript\b/i,
      /\bdebug\b/i,
    ],
    keywords: [
      'code',
      'implement',
      'function',
      'api',
      'commit',
      'github',
      'lint',
      'build',
      'deploy',
    ],
  },
  {
    type: 'document',
    patterns: [/\bmemo\b/i, /\bproposal\b/i, /\bwrite-?up\b/i, /\brfc\b/i],
    keywords: [
      'document',
      'summary',
      'report',
      'memo',
      'write',
      'edit',
      'proofread',
      'convert',
      'pdf',
      'docx',
    ],
  },
  {
    type: 'data',
    patterns: [/\bcsv\b/i, /\bsql\b/i, /\bdashboard\b/i, /\betl\b/i],
    keywords: ['data', 'dataset', 'chart', 'spreadsheet', 'xlsx', 'analyze', 'metrics', 'table'],
  },
  {
    type: 'creative',
    patterns: [/\bstory\b/i, /\bcampaign\b/i, /\bbrand\b/i],
    keywords: ['creative', 'copy', 'marketing', 'headline', 'slogan', 'design', 'brainstorm'],
  },
  {
    type: 'ops',
    patterns: [/\bci\s*\/\s*cd\b/i, /\bincident\b/i, /\bon-?call\b/i, /\binfra\b/i],
    keywords: [
      'ops',
      'deploy',
      'monitor',
      'incident',
      'runbook',
      'kubernetes',
      'server',
      'pipeline',
    ],
  },
  {
    type: 'consumer',
    patterns: [/\brecipe\b/i, /\bitinerary\b/i, /\bshopping\b/i],
    keywords: ['personal', 'travel', 'recipe', 'book', 'movie', 'recommend', 'plan weekend'],
  },
];

const CAPABILITY_RULES: { capability: string; patterns: RegExp[]; keywords: string[] }[] = [
  { capability: 'pdf-read', patterns: [/\bpdf\b/i], keywords: ['pdf', 'read pdf', 'extract pdf'] },
  { capability: 'pdf-reading', patterns: [], keywords: ['pdf reading', 'parse pdf'] },
  {
    capability: 'pptx-write',
    patterns: [/\bpowerpoint\b/i, /\bslides?\b/i],
    keywords: ['pptx', 'deck', 'powerpoint', 'presentation'],
  },
  {
    capability: 'docx-write',
    patterns: [/\bword doc/i],
    keywords: ['docx', 'word document', 'microsoft word'],
  },
  {
    capability: 'xlsx-write',
    patterns: [/\bexcel\b/i],
    keywords: ['xlsx', 'spreadsheet', 'excel'],
  },
  {
    capability: 'web-search',
    patterns: [/\bsearch the web\b/i],
    keywords: ['search', 'lookup', 'google', 'browser'],
  },
  {
    capability: 'file-reading',
    patterns: [/\bread (this )?file/i],
    keywords: ['read file', 'open file', 'ingest document'],
  },
  {
    capability: 'format-convert',
    patterns: [/\bconvert to\b/i],
    keywords: ['convert', 'transform format', 'export as'],
  },
  {
    capability: 'doc-coauthoring',
    patterns: [],
    keywords: ['coauthor', 'collaborate', 'draft together'],
  },
  {
    capability: 'internal-comms',
    patterns: [],
    keywords: ['internal comms', 'all-hands', 'announcement email'],
  },
  {
    capability: 'code-graph',
    patterns: [/\b(call graph|dependency graph)\b/i],
    keywords: ['code graph', 'ast', 'static analysis'],
  },
  {
    capability: 'pr-risk-scorer',
    patterns: [],
    keywords: ['risk score', 'pr risk', 'change risk'],
  },
  {
    capability: 'caveman',
    patterns: [/\bconcise\b/i, /\bshort answer\b/i],
    keywords: ['caveman', 'brief', 'tl;dr', 'token'],
  },
];

const CAPABILITY_TO_SUGGESTED_SKILL: Record<string, string> = {
  'pdf-read': 'pdf-reader',
  'pdf-reading': 'pdf-reader',
  'pptx-write': 'pptx-author',
  'docx-write': 'docx-author',
  'xlsx-write': 'xlsx-tools',
  'web-search': 'web-search-skill',
  'file-reading': 'file-reading',
  'format-convert': 'document-converter',
  'doc-coauthoring': 'doc-coauthor',
  'internal-comms': 'internal-comms-helper',
  'code-graph': 'code-graph',
  'pr-risk-scorer': 'pr-risk-scorer',
  caveman: 'caveman',
};

function scoreTaskType(text: string, rule: (typeof TASK_RULES)[0]): number {
  let s = 0;
  for (const p of rule.patterns) {
    if (p.test(text)) s += 3;
  }
  const lower = text.toLowerCase();
  for (const k of rule.keywords) {
    if (lower.includes(k)) s += 1;
  }
  return s;
}

function scoreCapability(text: string, rule: (typeof CAPABILITY_RULES)[0]): number {
  let s = 0;
  for (const p of rule.patterns) {
    if (p.test(text)) s += 4;
  }
  const lower = text.toLowerCase();
  for (const k of rule.keywords) {
    if (lower.includes(k.toLowerCase())) s += 1;
  }
  return s;
}

function normalizeConfidence(raw: number, maxExpected: number): number {
  if (maxExpected <= 0) return 0;
  return Math.min(1, raw / maxExpected);
}

/**
 * Rule-based intent classification (keywords + regex). No ML.
 */
export function classifyIntent(userMessage: string): TaskIntent {
  const text = userMessage.trim();
  const scores = TASK_RULES.map((r) => ({ type: r.type, score: scoreTaskType(text, r) }));
  const maxTask = Math.max(0, ...scores.map((s) => s.score));
  const topTypes = scores.filter((s) => s.score === maxTask && s.score > 0).map((s) => s.type);

  let taskType: TaskType = 'mixed';
  if (topTypes.length === 1) {
    [taskType] = topTypes;
  } else if (topTypes.length > 1) {
    taskType = 'mixed';
  } else {
    const fallback = scores.sort((a, b) => b.score - a.score)[0];
    taskType = fallback.score > 0 ? fallback.type : 'mixed';
  }

  const capScores = CAPABILITY_RULES.map((r) => ({
    capability: r.capability,
    score: scoreCapability(text, r),
  }))
    .filter((c) => c.score > 0)
    .sort((a, b) => b.score - a.score);

  const requiredCapabilities = [...new Set(capScores.map((c) => c.capability))];
  const suggestedSkills = [
    ...new Set(requiredCapabilities.map((c) => CAPABILITY_TO_SUGGESTED_SKILL[c] ?? `${c}-skill`)),
  ];

  const capRaw = capScores.reduce((a, c) => a + c.score, 0);
  const taskRaw = maxTask;
  const combinedRaw = taskRaw * 2 + capRaw;
  const maxExpected = Math.max(12, taskRaw * 2 + (capScores[0]?.score ?? 0) * 3);
  const confidence = normalizeConfidence(combinedRaw, maxExpected);

  return {
    taskType,
    requiredCapabilities,
    suggestedSkills,
    confidence: Number(confidence.toFixed(4)),
  };
}
