import { HelpEngine } from './help-engine';
import { registerDefaultHelpCommands } from './register-default-commands';

describe('HelpEngine', () => {
  it('lists subcommands', () => {
    const engine = new HelpEngine();
    registerDefaultHelpCommands(engine);
    expect(engine.listTopics().length).toBeGreaterThanOrEqual(8);
  });

  it('renders unknown skill as structured JSON via handleHelp path', async () => {
    const engine = new HelpEngine();
    registerDefaultHelpCommands(engine);
    const out = await engine.render('not-a-real-skill');
    expect(out).toContain('skill_not_found');
  });

  it('suggests partial topics', () => {
    const engine = new HelpEngine();
    registerDefaultHelpCommands(engine);
    expect(engine.suggest('sea').length).toBeGreaterThan(0);
  });

  it('describe returns summary', () => {
    const engine = new HelpEngine();
    expect(engine.describe('install')).toContain('install');
  });

  it('register is a no-op', () => {
    const engine = new HelpEngine();
    engine.register({ name: 'x', summary: 'y', run: () => 'z' });
    expect(engine.listTopics()).not.toContain('x');
  });

  it('setContext and render markdown/json targets', async () => {
    const engine = new HelpEngine();
    engine.setContext({ benchmark: { p50DiscoveryMs: 1 } });
    expect(engine.getContext().benchmark?.p50DiscoveryMs).toBe(1);
    const md = await engine.render('benchmark', 'markdown');
    expect(md).toContain('p50DiscoveryMs');
    const json = await engine.render('benchmark', 'json');
    const outer = JSON.parse(json) as { format: string };
    expect(outer.format).toBe('json');
  });
});
