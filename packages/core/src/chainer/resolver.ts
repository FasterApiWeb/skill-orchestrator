import { randomUUID } from 'crypto';

import type { SkillDiscovery } from '../discovery/skill-discovery';
import type { SkillManifest } from '../models/skill-manifest';
import type { RemoteSkillEntry } from '../models/remote-registry';
import { WORKFLOW_TEMPLATE_CAPABILITIES } from './templates';
import type {
  ResolvedSkill,
  SkillGap,
  TaskIntent,
  Workflow,
  WorkflowStep,
  WorkflowTemplateId,
} from './models';

export interface ResolverDeps {
  discovery: Pick<SkillDiscovery, 'search'>;
}

export interface ResolveWorkflowOptions {
  templateId?: WorkflowTemplateId;
  /** Override workflow id (default: random UUID) */
  workflowId?: string;
}

/** Default semantic I/O types per capability for ordering. */
export const CAPABILITY_IO: Record<string, { consumes: string[]; produces: string[] }> = {
  'pdf-read': { consumes: ['artifact'], produces: ['text', 'pdf-content'] },
  'pdf-reading': { consumes: ['artifact'], produces: ['text', 'pdf-content'] },
  'pptx-write': { consumes: ['text', 'slides-outline'], produces: ['pptx'] },
  'docx-write': { consumes: ['text', 'document-draft'], produces: ['docx'] },
  'xlsx-write': { consumes: ['text', 'table-data'], produces: ['xlsx'] },
  'web-search': { consumes: ['query'], produces: ['search-results'] },
  'file-reading': { consumes: ['artifact'], produces: ['file-content'] },
  'format-convert': { consumes: ['file-content'], produces: ['artifact'] },
  'doc-coauthoring': { consumes: ['text', 'file-content'], produces: ['document-draft'] },
  'internal-comms': { consumes: ['document-draft'], produces: ['comms-draft'] },
  'code-graph': { consumes: ['repo'], produces: ['graph'] },
  'pr-risk-scorer': { consumes: ['graph', 'repo'], produces: ['risk-report'] },
  caveman: { consumes: ['text', 'risk-report', 'file-content'], produces: ['summary'] },
};

const DEFAULT_IO = { consumes: ['task'], produces: ['output'] };

function ioForCapability(cap: string): { consumes: string[]; produces: string[] } {
  return CAPABILITY_IO[cap] ?? DEFAULT_IO;
}

/** Derive chaining tags from manifest fields (tags, triggers, name, category). */
export function inferSkillProfile(manifest: SkillManifest): {
  capabilities: string[];
  consumes: string[];
  produces: string[];
} {
  const caps = new Set<string>();
  manifest.tags?.forEach((t) => caps.add(t.toLowerCase()));
  manifest.triggers?.forEach((tr) => tr.keywords?.forEach((k) => caps.add(k.toLowerCase())));
  const name = manifest.name.toLowerCase();
  const cat = String(manifest.category).toLowerCase();

  const addIf = (cond: boolean, c: string): void => {
    if (cond) caps.add(c);
  };

  addIf(name.includes('pdf'), 'pdf-read');
  addIf(name.includes('pdf'), 'pdf-reading');
  addIf(name.includes('pptx') || name.includes('slide'), 'pptx-write');
  addIf(name.includes('docx') || name.includes('word'), 'docx-write');
  addIf(name.includes('xlsx') || name.includes('excel'), 'xlsx-write');
  addIf(name.includes('search') || name.includes('web'), 'web-search');
  addIf(name.includes('read') && name.includes('file'), 'file-reading');
  addIf(name.includes('convert'), 'format-convert');
  addIf(name.includes('graph') || name.includes('ast'), 'code-graph');
  addIf(name.includes('risk'), 'pr-risk-scorer');
  addIf(name.includes('caveman') || name.includes('brief'), 'caveman');
  addIf(cat.includes('data'), 'xlsx-write');

  const capabilities = [...caps];
  const consumes = new Set<string>();
  const produces = new Set<string>();
  for (const c of capabilities) {
    const io = ioForCapability(c);
    io.consumes.forEach((x) => consumes.add(x));
    io.produces.forEach((x) => produces.add(x));
  }
  if (capabilities.length === 0) {
    const fallback = ioForCapability('task');
    return { capabilities: [], consumes: fallback.consumes, produces: fallback.produces };
  }
  return { capabilities, consumes: [...consumes], produces: [...produces] };
}

export function resolvedSkillFromManifest(manifest: SkillManifest): ResolvedSkill {
  const { capabilities, consumes, produces } = inferSkillProfile(manifest);
  return {
    name: manifest.name,
    manifest,
    capabilities,
    consumes,
    produces,
  };
}

function bestSkillForCapability(capability: string, skills: ResolvedSkill[]): ResolvedSkill | null {
  const c = capability.toLowerCase().replace(/_/g, '-');
  const scored = skills
    .map((s) => {
      let score = 0;
      if (s.capabilities.includes(capability) || s.capabilities.includes(c)) score += 20;
      if (s.name.toLowerCase().includes(c.replace(/-/g, ''))) score += 8;
      if (s.name.toLowerCase() === c) score += 25;
      for (const cap of s.capabilities) {
        if (cap.includes(c) || c.includes(cap)) score += 2;
      }
      const m = `${s.manifest.description} ${s.manifest.name}`.toLowerCase();
      if (m.includes(c)) score += 3;
      return { s, score };
    })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score);
  return scored[0]?.s ?? null;
}

function topologicalSortSteps(steps: WorkflowStep[]): WorkflowStep[] {
  if (steps.length <= 1) return steps.map((s, i) => ({ ...s, order: i }));

  const n = steps.length;
  const adj: number[][] = Array.from({ length: n }, () => []);
  const indeg = new Array(n).fill(0);

  for (let i = 0; i < n; i += 1) {
    for (let j = 0; j < n; j += 1) {
      if (i === j) continue;
      for (const p of steps[i].produces) {
        if (steps[j].consumes.includes(p)) {
          adj[i].push(j);
          indeg[j] += 1;
        }
      }
    }
  }

  const q: number[] = [];
  for (let i = 0; i < n; i += 1) {
    if (indeg[i] === 0) q.push(i);
  }
  q.sort((a, b) => steps[a].order - steps[b].order);

  const out: number[] = [];
  while (q.length > 0) {
    const u = q.shift()!;
    out.push(u);
    for (const v of adj[u]) {
      indeg[v] -= 1;
      if (indeg[v] === 0) q.push(v);
    }
    q.sort((a, b) => steps[a].order - steps[b].order);
  }

  if (out.length !== n) {
    return [...steps].sort((a, b) => a.order - b.order).map((s, i) => ({ ...s, order: i }));
  }

  return out.map((ix, pos) => ({ ...steps[ix], order: pos }));
}

function estimateMinutes(steps: WorkflowStep[], gapCount: number): number {
  return Math.ceil(2 + steps.length * 1.5 + gapCount * 3);
}

function searchQueryForCapability(cap: string): string {
  return cap.replace(/-/g, ' ');
}

/**
 * Builds a workflow: maps capabilities → installed skills, discovers candidates for gaps,
 * orders steps by declared I/O overlap.
 */
export async function resolveWorkflow(
  intent: TaskIntent,
  installedManifests: SkillManifest[],
  deps: ResolverDeps,
  options?: ResolveWorkflowOptions,
): Promise<Workflow> {
  const installed = installedManifests.map(resolvedSkillFromManifest);
  let capabilityList: string[];

  if (options?.templateId) {
    capabilityList = [...WORKFLOW_TEMPLATE_CAPABILITIES[options.templateId]];
    if (options.templateId === 'TOKEN_OPTIMIZATION' && intent.requiredCapabilities.length > 0) {
      capabilityList = [...intent.requiredCapabilities, ...capabilityList];
    }
  } else if (intent.requiredCapabilities.length > 0) {
    capabilityList = [...intent.requiredCapabilities];
  } else {
    capabilityList = ['file-reading', 'format-convert'];
  }

  const stepsDraft: WorkflowStep[] = [];
  const gaps: SkillGap[] = [];

  for (let i = 0; i < capabilityList.length; i += 1) {
    const capability = capabilityList[i];
    const io = ioForCapability(capability);
    const skill = bestSkillForCapability(capability, installed);

    let candidates: RemoteSkillEntry[] = [];
    if (!skill) {
      const res = await deps.discovery.search(searchQueryForCapability(capability), 5);
      candidates = res.items.slice(0, 5);
      gaps.push({ capability, candidates });
    }

    stepsDraft.push({
      id: `step-${capability}-${i}`,
      order: i,
      capability,
      skill,
      candidates,
      consumes: [...io.consumes],
      produces: [...io.produces],
    });
  }

  const ordered = topologicalSortSteps(stepsDraft);
  const gapCount = gaps.length;

  return {
    id: options?.workflowId ?? randomUUID(),
    intent,
    steps: ordered,
    gaps,
    estimatedTimeMinutes: estimateMinutes(ordered, gapCount),
    templateId: options?.templateId,
  };
}
