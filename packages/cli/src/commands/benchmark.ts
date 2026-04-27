import { TokenMonitorStorage, defaultTokenMonitorPath } from '@skill-orchestrator/core';
import chalk from 'chalk';
import path from 'path';

import { getRuntime } from '../runtime';

export async function runBenchmarkCommand(input: {
  days: number;
  skill?: string;
  json: boolean;
}): Promise<void> {
  const { config } = getRuntime();
  const mainDb = path.join(config.storage.dataDir, 'registry.db');
  const tokenPath = defaultTokenMonitorPath(mainDb);
  const storage = new TokenMonitorStorage(tokenPath);

  try {
    const currentRow = storage.db
      .prepare(
        `SELECT session_id FROM skill_usage ORDER BY datetime(timestamp) DESC LIMIT 1`,
      )
      .get() as { session_id: string } | undefined;

    const currentSession = currentRow?.session_id;
    const current = currentSession ? storage.aggregateSession(currentSession) : null;
    const historical = storage.aggregateHistorical(input.days);
    const { totalSessions, totalTokens, tokensSaved, bySkill: historicalBySkill } = historical;

    let bySkill = historicalBySkill;
    if (input.skill) {
      const want = input.skill.toLowerCase();
      bySkill = bySkill.filter((s) => s.skillName.toLowerCase() === want);
    }

    if (input.json) {
      // eslint-disable-next-line no-console
      console.log(
        JSON.stringify(
          {
            currentSessionId: currentSession ?? null,
            current,
            historical: { totalSessions, totalTokens, tokensSaved, bySkill },
          },
          null,
          2,
        ),
      );
      return;
    }

    // eslint-disable-next-line no-console
    console.log(chalk.bold('Token benchmark'));
    if (currentSession && current) {
      // eslint-disable-next-line no-console
      console.log(chalk.cyan(`Current session ${currentSession}`));
      // eslint-disable-next-line no-console
      console.log(`  tokens: ${current.totalTokens}  saved: ${current.tokensSaved}`);
      for (const b of current.breakdown) {
        if (input.skill && b.skillName.toLowerCase() !== input.skill.toLowerCase()) continue;
        // eslint-disable-next-line no-console
        console.log(
          `    ${b.skillName}: in ${b.tokensIn} out ${b.tokensOut} calls ${b.calls}`,
        );
      }
    } else {
      // eslint-disable-next-line no-console
      console.log(chalk.dim('No current session usage recorded.'));
    }

    // eslint-disable-next-line no-console
    console.log(chalk.bold(`\nLast ${input.days} day(s)`));
    // eslint-disable-next-line no-console
    console.log(
      `  sessions (approx): ${totalSessions}  tokens: ${totalTokens}  saved: ${tokensSaved}`,
    );
    for (const b of bySkill) {
      // eslint-disable-next-line no-console
      console.log(`    ${b.skillName}: in ${b.tokensIn} out ${b.tokensOut} calls ${b.calls}`);
    }
  } finally {
    storage.close();
  }
}
