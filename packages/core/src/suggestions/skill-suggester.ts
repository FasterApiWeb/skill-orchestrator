export type TaskKind = 'coding' | 'qa' | 'unknown';

export interface WorkspaceSignals {
  /** Detected programming languages from file extensions. */
  languages: string[];
  task: TaskKind;
}

/**
 * Heuristic recommender mapping workspace context to curated skill ids.
 */
export class SkillSuggester {
  suggest(signals: WorkspaceSignals): { skills: string[]; rationale: string } {
    if (signals.task === 'coding') {
      return {
        skills: ['caveman', 'code-graph', 'pr-risk-scorer'],
        rationale: 'Coding task: prioritize compression, dependency graph, and risk scoring skills.',
      };
    }
    if (signals.task === 'qa') {
      return {
        skills: ['caveman'],
        rationale: 'Q&A heavy workload: prioritize token-saving compression skills.',
      };
    }
    return {
      skills: ['caveman'],
      rationale: 'Default suggestion focuses on prompt compression for general tasks.',
    };
  }

  inferTaskFromLanguages(languages: string[]): TaskKind {
    const codeLike = new Set(['ts', 'js', 'py', 'go', 'rs', 'java', 'cs']);
    if (languages.some((l) => codeLike.has(l.toLowerCase()))) return 'coding';
    if (languages.length === 0) return 'qa';
    return 'unknown';
  }
}
