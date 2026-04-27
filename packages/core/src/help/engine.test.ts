import { handleHelp } from './engine';
import type { HelpInstalledSkill } from './types';

const sampleSkill: HelpInstalledSkill = {
  name: 'demo-skill',
  description: 'Demo',
  status: 'installed',
  triggers: ['on save'],
  platforms: ['cursor', 'vscode'],
  examplePrompt: 'Run demo',
  chainsWith: ['other'],
  estimatedTimeMinutes: 3,
  troubleshooting: ['Reinstall'],
};

describe('handleHelp', () => {
  it('root returns table', async () => {
    const r = await handleHelp([]);
    expect(r.format).toBe('table');
    expect(r.content).toContain('/help search');
  });

  it('topics aliases root', async () => {
    const a = await handleHelp([]);
    const b = await handleHelp(['topics']);
    expect(a.content).toBe(b.content);
  });

  it('skills lists by platform', async () => {
    const r = await handleHelp(['skills'], { installed: [sampleSkill] });
    expect(r.content).toContain('cursor');
    expect(r.content).toContain('demo-skill');
  });

  it('skills empty state', async () => {
    const r = await handleHelp(['skills'], {});
    expect(r.content).toContain('No installed skills');
  });

  it('skill detail json', async () => {
    const r = await handleHelp(['demo-skill'], { installed: [sampleSkill] });
    expect(r.format).toBe('json');
    const j = JSON.parse(r.content) as { name: string };
    expect(j.name).toBe('demo-skill');
  });

  it('install platforms workflows novice return text or table', async () => {
    expect((await handleHelp(['install'])).format).toBe('text');
    expect((await handleHelp(['platforms'])).format).toBe('table');
    expect((await handleHelp(['workflows'])).format).toBe('table');
    expect((await handleHelp(['novice'])).format).toBe('text');
  });

  it('benchmark returns json', async () => {
    const r = await handleHelp(['benchmark'], {
      benchmark: { searchesLast24h: 42, p50DiscoveryMs: 99 },
    });
    expect(r.format).toBe('json');
    const j = JSON.parse(r.content) as { searchesLast24h: number };
    expect(j.searchesLast24h).toBe(42);
  });

  it('search requires query or discovery', async () => {
    const empty = await handleHelp(['search']);
    expect(empty.content).toContain('Usage');
    const noDisc = await handleHelp(['search', 'pdf'], {});
    expect(noDisc.content).toContain('not configured');
  });

  it('search with mock discovery', async () => {
    const r = await handleHelp(['search', 'x'], {
      discovery: {
        search: jest.fn().mockResolvedValue({
          query: 'x',
          items: [
            {
              name: 'a',
              latestVersion: '1',
              description: 'd',
              category: 'u',
              author: 't',
              downloadCount: 0,
              rating: null,
              ratingCount: 0,
              publishedAt: '',
              updatedAt: '',
              tags: [],
              deprecated: false,
              packageChecksum: '',
              downloadUrl: '',
              homepage: null,
            },
          ],
          totalCount: 1,
          page: 1,
          pageSize: 10,
          generatedAt: '',
          registryUrl: '',
        }),
      },
    });
    expect(r.format).toBe('json');
    const j = JSON.parse(r.content) as { items: { name: string }[] };
    expect(j.items[0].name).toBe('a');
  });

  it('platforms uses context matrix when provided', async () => {
    const r = await handleHelp(['platforms'], {
      platforms: [{ id: 'custom', label: 'Custom IDE', supported: false, notes: 'beta' }],
    });
    expect(r.content).toContain('Custom IDE');
    expect(r.content).toContain('beta');
  });

  it('skill guide uses defaults for optional fields', async () => {
    const r = await handleHelp(['minimal'], {
      installed: [
        {
          name: 'minimal',
          description: 'Min',
          status: 'installed',
          triggers: [],
          platforms: ['vscode'],
        },
      ],
    });
    const j = JSON.parse(r.content) as { chainsWith: string[]; estimatedTime: number };
    expect(j.chainsWith).toContain('caveman');
    expect(j.estimatedTime).toBe(2);
  });

  it('diagnose flow', async () => {
    const q1 = await handleHelp(['diagnose']);
    expect(q1.content).toContain('step 1');
    const leaf = await handleHelp(['diagnose', 'yes']);
    expect(leaf.content).toContain('install');
    const q2 = await handleHelp(['diagnose', 'no']);
    expect(q2.content).toContain('step 2');
    const tri = await handleHelp(['diagnose', 'no', 'yes']);
    expect(tri.content).toContain('triggers');
    const q3 = await handleHelp(['diagnose', 'no', 'no']);
    expect(q3.content).toContain('step 3');
    const wf = await handleHelp(['diagnose', 'no', 'no', 'yes']);
    expect(wf.content).toContain('workflow');
    const gen = await handleHelp(['diagnose', 'no', 'no', 'no']);
    expect(gen.content).toContain('General');
  });
});
