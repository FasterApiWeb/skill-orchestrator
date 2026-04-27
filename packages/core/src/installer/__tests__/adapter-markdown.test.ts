import { formatCodexSystemPromptSnippet, stripBashSections } from '../adapter-markdown';
import { minimalManifest } from './memfs-setup';

describe('adapter-markdown', () => {
  it('stripBashSections removes bash fences', () => {
    const md = '# T\n```bash\nrm -rf /\n```\nbody';
    expect(stripBashSections(md).includes('rm -rf')).toBe(false);
    expect(stripBashSections(md).includes('body')).toBe(true);
  });

  it('formatCodexSystemPromptSnippet prefixes manifest', () => {
    const m = minimalManifest('x');
    const s = formatCodexSystemPromptSnippet('hello', m);
    expect(s).toContain('Skill: x');
    expect(s).toContain('hello');
  });
});
