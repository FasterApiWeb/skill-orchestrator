import { SkillSuggester } from './skill-suggester';

describe('SkillSuggester', () => {
  it('suggests coding stack', () => {
    const s = new SkillSuggester();
    const r = s.suggest({ languages: ['ts'], task: 'coding' });
    expect(r.skills).toContain('caveman');
    expect(r.skills).toContain('code-graph');
  });

  it('infers coding from languages', () => {
    const s = new SkillSuggester();
    expect(s.inferTaskFromLanguages(['ts'])).toBe('coding');
    expect(s.inferTaskFromLanguages([])).toBe('qa');
  });
});
