import chalk from 'chalk';

import type { HelpOutputTarget, HelpResponse } from './types';

function formatTerminalText(content: string): string {
  return content
    .split('\n')
    .map((line) => {
      if (line.startsWith('# ')) return chalk.bold.underline(line.slice(2));
      if (line.startsWith('## ')) return chalk.bold(line.slice(3));
      if (line.startsWith('- ') || line.startsWith('* ')) return chalk.cyan(line);
      if (/^\d+\.\s/.test(line)) return chalk.green(line);
      return line;
    })
    .join('\n');
}

function formatTerminalTable(content: string): string {
  const lines = content.trim().split('\n').filter(Boolean);
  if (lines.length === 0) return '';
  return lines
    .map((line, i) => {
      if (i === 0) return chalk.bold(line);
      if (line.includes('|')) {
        const cells = line.split('|').map((c) => c.trim());
        return cells.map((c, j) => (j === 0 ? chalk.yellow(c) : c)).join(' │ ');
      }
      return line;
    })
    .join('\n');
}

/**
 * Renders a help response for terminals (chalk), Markdown, or raw JSON transport.
 */
export function formatHelpResponse(response: HelpResponse, target: HelpOutputTarget): string {
  if (target === 'json') {
    return JSON.stringify(
      {
        format: response.format,
        content: response.content,
      },
      null,
      2,
    );
  }

  if (target === 'markdown') {
    if (response.format === 'table') {
      return `${response.content}\n`;
    }
    if (response.format === 'json') {
      return ['```json', response.content, '```'].join('\n');
    }
    return `${response.content}\n`;
  }

  if (response.format === 'table') {
    return formatTerminalTable(response.content);
  }
  if (response.format === 'json') {
    try {
      const parsed: unknown = JSON.parse(response.content);
      return chalk.gray(JSON.stringify(parsed, null, 2));
    } catch {
      return response.content;
    }
  }
  return formatTerminalText(response.content);
}

export function validateHelpResponse(response: HelpResponse): boolean {
  if (response.format === 'json') {
    try {
      JSON.parse(response.content);
      return true;
    } catch {
      return false;
    }
  }
  return typeof response.content === 'string' && response.content.length >= 0;
}
