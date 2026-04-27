import type { SkillDiscovery } from '../discovery/skill-discovery';
import type { TaskIntent } from './models';
import {
  CAPABILITY_IO,
  inferSkillProfile,
  resolveWorkflow,
  resolvedSkillFromManifest,
} from './resolver';
import { testManifest, remoteSkill } from './__tests__/fixtures';
import { classifyIntent } from './intent-classifier';

describe('inferSkillProfile', () => {
  it('infers pdf from name', () => {
    const p = inferSkillProfile(testManifest('acme-pdf-reader', { tags: ['pdf'] }));
    expect(p.capabilities).toContain('pdf-read');
    expect(p.produces.length).toBeGreaterThan(0);
  });

  it('returns default io when no signals', () => {
    const p = inferSkillProfile(testManifest('plain-skill'));
    expect(p.capabilities.length).toBe(0);
    expect(p.consumes).toEqual(['task']);
  });
});

describe('resolvedSkillFromManifest', () => {
  it('builds ResolvedSkill', () => {
    const m = testManifest('pptx-author', { tags: ['pptx', 'slides'] });
    const r = resolvedSkillFromManifest(m);
    expect(r.name).toBe('pptx-author');
    expect(r.capabilities).toContain('pptx-write');
  });
});

describe('resolveWorkflow', () => {
  const discovery: Pick<SkillDiscovery, 'search'> = {
    search: jest.fn().mockResolvedValue({
      query: '',
      items: [remoteSkill('gap-skill-a'), remoteSkill('gap-skill-b')],
      totalCount: 2,
      page: 1,
      pageSize: 5,
      generatedAt: new Date().toISOString(),
      registryUrl: 'https://r',
    }),
  };

  beforeEach(() => {
    (discovery.search as jest.Mock).mockClear();
  });

  it('maps installed skills to capabilities and leaves no gaps when matched', async () => {
    const intent = classifyIntent('read pdf');
    const installed = [testManifest('my-pdf-tool', { tags: ['pdf', 'pdf-read'] })];
    const wf = await resolveWorkflow(intent, installed, { discovery });
    expect(wf.gaps.length).toBe(0);
    expect(wf.steps.every((s) => s.skill !== null)).toBe(true);
    expect(discovery.search).not.toHaveBeenCalled();
  });

  it('detects gaps and fetches top 5 candidates per gap', async () => {
    const intent: TaskIntent = {
      taskType: 'document',
      requiredCapabilities: ['nonexistent-cap-xyz'],
      suggestedSkills: [],
      confidence: 0.5,
    };
    const wf = await resolveWorkflow(intent, [], { discovery });
    expect(wf.gaps).toHaveLength(1);
    expect(wf.steps[0].candidates.length).toBeLessThanOrEqual(5);
    expect(discovery.search).toHaveBeenCalled();
  });

  it('uses CODING_REVIEW template capabilities', async () => {
    const intent = classifyIntent('code');
    const wf = await resolveWorkflow(intent, [], { discovery }, { templateId: 'CODING_REVIEW' });
    expect(wf.templateId).toBe('CODING_REVIEW');
    expect(wf.steps.map((s) => s.capability)).toEqual(
      expect.arrayContaining(['code-graph', 'pr-risk-scorer', 'caveman']),
    );
  });

  it('orders steps using I/O when graph implies dependency', async () => {
    const intent: TaskIntent = {
      taskType: 'coding',
      requiredCapabilities: ['code-graph', 'pr-risk-scorer'],
      suggestedSkills: [],
      confidence: 0.9,
    };
    const wf = await resolveWorkflow(intent, [], { discovery });
    const graphIdx = wf.steps.findIndex((s) => s.capability === 'code-graph');
    const riskIdx = wf.steps.findIndex((s) => s.capability === 'pr-risk-scorer');
    expect(graphIdx).toBeLessThan(riskIdx);
  });

  it('estimates time from steps and gaps', async () => {
    const intent: TaskIntent = {
      taskType: 'data',
      requiredCapabilities: ['a', 'b'],
      suggestedSkills: [],
      confidence: 0.2,
    };
    const wf = await resolveWorkflow(intent, [], { discovery });
    expect(wf.estimatedTimeMinutes).toBeGreaterThan(0);
  });

  it('falls back when intent has no capabilities', async () => {
    const intent: TaskIntent = {
      taskType: 'mixed',
      requiredCapabilities: [],
      suggestedSkills: [],
      confidence: 0,
    };
    const wf = await resolveWorkflow(intent, [], { discovery });
    expect(wf.steps.length).toBeGreaterThan(0);
  });

  it('respects workflowId option', async () => {
    const intent = classifyIntent('pdf');
    const wf = await resolveWorkflow(intent, [], { discovery }, { workflowId: 'fixed-id' });
    expect(wf.id).toBe('fixed-id');
  });

  it('DOCUMENT_CONVERT template expands capabilities', async () => {
    const intent = classifyIntent('x');
    const wf = await resolveWorkflow(intent, [], { discovery }, { templateId: 'DOCUMENT_CONVERT' });
    expect(wf.steps.map((s) => s.capability)).toEqual(['file-reading', 'format-convert']);
  });

  it('TOKEN_OPTIMIZATION prepends intent capabilities', async () => {
    const intent: TaskIntent = {
      taskType: 'coding',
      requiredCapabilities: ['web-search'],
      suggestedSkills: [],
      confidence: 0.5,
    };
    const wf = await resolveWorkflow(
      intent,
      [],
      { discovery },
      { templateId: 'TOKEN_OPTIMIZATION' },
    );
    expect(wf.steps[0].capability).toBe('web-search');
    expect(wf.steps.some((s) => s.capability === 'caveman')).toBe(true);
  });

  it('topologicalSort falls back to stable order on cycle', async () => {
    const intent: TaskIntent = {
      taskType: 'data',
      requiredCapabilities: ['web-search', 'web-search'],
      suggestedSkills: [],
      confidence: 0.1,
    };
    const wf = await resolveWorkflow(intent, [], { discovery });
    expect(wf.steps.length).toBe(2);
  });
});

describe('CAPABILITY_IO', () => {
  it('exports io for key capabilities', () => {
    expect(CAPABILITY_IO['pptx-write'].produces).toContain('pptx');
    expect(CAPABILITY_IO.caveman.produces).toContain('summary');
  });
});
