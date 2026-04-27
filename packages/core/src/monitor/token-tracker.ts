/**
 * Estimates token savings when skills compress prompts (e.g. "caveman" summarization).
 */
export class TokenTracker {
  private saved = 0;

  private baseline = 0;

  recordSessionBaseline(tokens: number): void {
    this.baseline = tokens;
  }

  recordSaved(tokens: number): void {
    this.saved += Math.max(0, tokens);
  }

  totalSaved(): number {
    return this.saved;
  }

  sessionBaseline(): number {
    return this.baseline;
  }
}
