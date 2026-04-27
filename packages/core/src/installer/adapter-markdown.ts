import type { SkillManifest } from '../models/skill-manifest';

/**
 * Removes bash-heavy blocks from markdown for non-shell agents (e.g. Codex).
 */
export function stripBashSections(markdown: string): string {
  let md = markdown.replace(/```bash[\s\S]*?```/gi, '');
  md = md.replace(/```sh[\s\S]*?```/gi, '');
  md = md.replace(/##\s*Bash\b[\s\S]*?(?=\n##|\n#[^#]|$)/gim, '');
  return md.replace(/\n{3,}/g, '\n\n').trim();
}

/**
 * Builds a copy-paste system prompt snippet for OpenAI Codex-style CLIs.
 */
export function formatCodexSystemPromptSnippet(markdown: string, manifest: SkillManifest): string {
  const header = `# Skill: ${manifest.name} (v${manifest.version})\n${manifest.description}\n\n`;
  return `${header}${markdown.trim()}\n`;
}
