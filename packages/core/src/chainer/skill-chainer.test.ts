import { SkillNotFoundError } from '../errors';
import { SkillChainer } from './skill-chainer';

describe('SkillChainer', () => {
  it('validates installed skills', () => {
    const chainer = new SkillChainer(new Set(['a', 'b']));
    expect(() => chainer.validate({ skills: ['a', 'b'] })).not.toThrow();
  });

  it('throws when skill missing', () => {
    const chainer = new SkillChainer(new Set(['a']));
    expect(() => chainer.validate({ skills: ['a', 'missing'] })).toThrow(SkillNotFoundError);
  });

  it('plan returns ordered skills', () => {
    const chainer = new SkillChainer(new Set(['x', 'y']));
    expect(chainer.plan({ skills: ['y', 'x'] })).toEqual(['y', 'x']);
  });
});
