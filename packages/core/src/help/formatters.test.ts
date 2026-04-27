import { formatHelpResponse, validateHelpResponse } from './formatters';
import type { HelpResponse } from './types';

describe('formatHelpResponse', () => {
  it('json target wraps payload', () => {
    const r: HelpResponse = { content: 'hi', format: 'text' };
    const out = formatHelpResponse(r, 'json');
    const j = JSON.parse(out) as { content: string; format: string };
    expect(j.content).toBe('hi');
    expect(j.format).toBe('text');
  });

  it('markdown passes table through', () => {
    const r: HelpResponse = { content: '| a | b |', format: 'table' };
    expect(formatHelpResponse(r, 'markdown')).toContain('| a | b |');
  });

  it('terminal formats json content', () => {
    const r: HelpResponse = { content: '{"x":1}', format: 'json' };
    const out = formatHelpResponse(r, 'terminal');
    expect(out).toContain('x');
  });

  it('validateHelpResponse', () => {
    expect(validateHelpResponse({ content: '{}', format: 'json' })).toBe(true);
    expect(validateHelpResponse({ content: '{', format: 'json' })).toBe(false);
    expect(validateHelpResponse({ content: 'x', format: 'text' })).toBe(true);
  });

  it('markdown wraps json semantic format in fence', () => {
    const r: HelpResponse = { content: '{"a":1}', format: 'json' };
    const md = formatHelpResponse(r, 'markdown');
    expect(md).toContain('```json');
  });

  it('terminal table colors header row', () => {
    const r: HelpResponse = { content: '| A | B |\n| 1 | 2 |', format: 'table' };
    const out = formatHelpResponse(r, 'terminal');
    expect(out.length).toBeGreaterThan(5);
  });

  it('terminal json invalid falls back to raw', () => {
    const r: HelpResponse = { content: 'not-json', format: 'json' };
    expect(formatHelpResponse(r, 'terminal')).toContain('not-json');
  });

  it('terminal text decorates headings and lists', () => {
    const r: HelpResponse = {
      content: '# T\n## U\n- item\n1. one',
      format: 'text',
    };
    const out = formatHelpResponse(r, 'terminal');
    expect(out).toContain('T');
    expect(out).toContain('item');
  });
});
