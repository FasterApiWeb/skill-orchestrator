import { Volume } from 'memfs';

import { validateSkillPackage } from '../validator';
import { PKG, createMemfsDeps, skillMdFrontmatter } from './memfs-setup';

describe('validateSkillPackage', () => {
  it('accepts valid small package', async () => {
    const vol = new Volume();
    const deps = createMemfsDeps(vol);
    vol.mkdirSync(PKG, { recursive: true });
    vol.writeFileSync(`${PKG}/SKILL.md`, skillMdFrontmatter('x'), 'utf8');
    const r = await validateSkillPackage(PKG, deps);
    expect(r.valid).toBe(true);
  });

  it('errors when SKILL.md missing', async () => {
    const vol = new Volume();
    const deps = createMemfsDeps(vol);
    vol.mkdirSync(PKG, { recursive: true });
    const r = await validateSkillPackage(PKG, deps);
    expect(r.valid).toBe(false);
    expect(r.errors.some((e) => e.includes('SKILL.md'))).toBe(true);
  });

  it('flags security patterns', async () => {
    const vol = new Volume();
    const deps = createMemfsDeps(vol);
    vol.mkdirSync(PKG, { recursive: true });
    vol.writeFileSync(
      `${PKG}/SKILL.md`,
      `---\nname: x\ndescription: yyyyyyyyyyyy\n---\n eval(1)`,
      'utf8',
    );
    const r = await validateSkillPackage(PKG, deps);
    expect(r.securityFlags).toContain('eval()');
  });

  it('rejects oversize tree', async () => {
    const vol = new Volume();
    const deps = createMemfsDeps(vol);
    vol.mkdirSync(PKG, { recursive: true });
    vol.writeFileSync(`${PKG}/SKILL.md`, skillMdFrontmatter('huge'), 'utf8');
    vol.writeFileSync(`${PKG}/big.bin`, Buffer.alloc(6 * 1024 * 1024), 'utf8');
    const r = await validateSkillPackage(PKG, deps);
    expect(r.valid).toBe(false);
  });
});
