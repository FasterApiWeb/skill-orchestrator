import { Command } from 'commander';

import { runHelpCommand } from './help';

describe('runHelpCommand', () => {
  it('prints default help', async () => {
    const log = jest.spyOn(console, 'log').mockImplementation(() => {});
    const program = new Command().name('skill-orchestrator');
    await runHelpCommand(program, undefined);
    expect(log.mock.calls.length).toBe(1);
    log.mockRestore();
  });
});
