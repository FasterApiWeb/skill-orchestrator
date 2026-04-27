import { ValidationError } from '../errors';
import { parseRemoteSearchResult } from './parse-remote-registry';

describe('parseRemoteSearchResult', () => {
  it('parses valid payload', () => {
    const now = new Date().toISOString();
    const r = parseRemoteSearchResult({
      query: 'q',
      items: [],
      totalCount: 0,
      page: 1,
      pageSize: 10,
      generatedAt: now,
      registryUrl: 'https://r.example',
    });
    expect(r.query).toBe('q');
  });

  it('throws on invalid', () => {
    expect(() => parseRemoteSearchResult({})).toThrow(ValidationError);
  });
});
