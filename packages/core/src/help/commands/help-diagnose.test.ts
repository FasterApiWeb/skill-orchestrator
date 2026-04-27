import { helpDiagnose, parseDiagnoseAnswers } from './help-diagnose';

describe('parseDiagnoseAnswers', () => {
  it('maps yes/no variants', () => {
    expect(parseDiagnoseAnswers(['yes', 'n'])).toEqual([true, false]);
    expect(parseDiagnoseAnswers(['maybe'])).toEqual([false]);
  });
});

describe('helpDiagnose', () => {
  it('falls through to general for unmatched deep paths', () => {
    const r = helpDiagnose({}, ['y', 'y', 'y']);
    expect(r.content).toContain('General');
  });
});
