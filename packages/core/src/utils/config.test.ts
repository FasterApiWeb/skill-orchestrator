import fs from 'fs';
import os from 'os';
import path from 'path';

import { ValidationError } from '../errors';
import { defaultResolvedConfig, loadGlobalConfigFile, resolveConfig } from './config';

describe('config', () => {
  it('resolves defaults', () => {
    const cfg = defaultResolvedConfig();
    expect(cfg.registry.url).toContain('registry');
    expect(cfg.maxConcurrency).toBeGreaterThan(0);
  });

  it('merges workspace', () => {
    const cfg = resolveConfig({}, { skills: ['a'], disabled: ['b'] });
    expect(cfg.workspace?.skills).toEqual(['a']);
  });

  it('loads global file', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'so-cfg-'));
    const file = path.join(dir, 'c.json');
    fs.writeFileSync(file, JSON.stringify({ registry: { url: 'https://example.com' } }), 'utf8');
    const g = await loadGlobalConfigFile(file);
    expect(g.registry?.url).toBe('https://example.com');
  });

  it('rejects invalid file', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'so-cfg2-'));
    const file = path.join(dir, 'bad.json');
    fs.writeFileSync(file, JSON.stringify({ unknownTopLevel: true }), 'utf8');
    await expect(loadGlobalConfigFile(file)).rejects.toThrow(ValidationError);
  });
});
