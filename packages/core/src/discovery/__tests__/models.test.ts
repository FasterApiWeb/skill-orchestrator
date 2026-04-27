import {
  parseDiscoveryOptions,
  parseRankedSkillResult,
  parseSkillSearchResult,
} from '../models';

describe('discovery models', () => {
  const valid = {
    name: 'n',
    description: 'desc',
    source: 'github',
    url: 'https://github.com/x',
    stars: 0,
    updatedAt: new Date().toISOString(),
    installCmd: 'i',
    compatibility: [],
    author: 'a',
    license: 'MIT',
  };

  it('parseSkillSearchResult accepts valid payload', () => {
    expect(parseSkillSearchResult(valid).name).toBe('n');
  });

  it('parseSkillSearchResult throws on invalid', () => {
    expect(() => parseSkillSearchResult({ ...valid, name: '' })).toThrow();
  });

  it('parseRankedSkillResult requires score and rank', () => {
    expect(() => parseRankedSkillResult({ ...valid, score: 1, rank: 1 })).not.toThrow();
    expect(() => parseRankedSkillResult({ ...valid, score: 101, rank: 1 })).toThrow();
  });

  it('parseDiscoveryOptions returns {} on garbage', () => {
    expect(parseDiscoveryOptions(null)).toEqual({});
    expect(parseDiscoveryOptions({ limit: 8 }).limit).toBe(8);
  });
});
